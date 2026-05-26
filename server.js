require("dotenv").config();
const express   = require("express");
const cors      = require("cors");
const bcrypt    = require("bcryptjs");
const jwt       = require("jsonwebtoken");
const multer    = require("multer");
const path      = require("path");
const { createClient } = require("@supabase/supabase-js");

const app     = express();
const upload  = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
const JWT_SECRET = process.env.JWT_SECRET || "change-me";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ── Auth middleware ──
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Unauthorised" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch(e) {
    res.status(401).json({ error: "Invalid token" });
  }
}

function adminOnly(req, res, next) {
  if (!req.user.is_admin) return res.status(403).json({ error: "Admin only" });
  next();
}

// ────────────────────────────────────────────
// AUTH
// ────────────────────────────────────────────

// POST /api/login
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  const { data: user, error } = await supabase
    .from("users")
    .select("*")
    .eq("email", email.toLowerCase().trim())
    .single();

  if (error || !user) return res.status(401).json({ error: "Invalid credentials" });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name, is_admin: user.is_admin },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.json({ token, user: { id: user.id, name: user.name, email: user.email, is_admin: user.is_admin } });
});

// ────────────────────────────────────────────
// PROJECTS
// ────────────────────────────────────────────

// GET /api/projects — client gets their own, admin gets all
app.get("/api/projects", auth, async (req, res) => {
  let query = supabase.from("projects").select("*, files(*)").order("created_at", { ascending: false });
  if (!req.user.is_admin) query = query.eq("client_email", req.user.email);

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/projects — admin only
app.post("/api/projects", auth, adminOnly, async (req, res) => {
  const { name, client_name, client_email, client_password, start_date, due_date } = req.body;
  if (!name || !client_name || !client_email || !client_password || !start_date || !due_date) {
    return res.status(400).json({ error: "All fields required" });
  }

  // Create or update client user
  const hash = await bcrypt.hash(client_password, 10);
  const { error: uErr } = await supabase.from("users").upsert({
    email: client_email.toLowerCase().trim(),
    name: client_name.toUpperCase(),
    password_hash: hash,
    is_admin: false
  }, { onConflict: "email" });

  if (uErr) return res.status(500).json({ error: uErr.message });

  // Create project
  const { data, error } = await supabase.from("projects").insert({
    name: name.toUpperCase(),
    client_name: client_name.toUpperCase(),
    client_email: client_email.toLowerCase().trim(),
    start_date,
    due_date
  }).select().single();

  if (error) return res.status(500).json({ error: error.message });

  // Log first update
  await supabase.from("updates").insert({
    project_id: data.id,
    text: "Project created and client access granted."
  });

  res.json(data);
});

// PATCH /api/projects/:id — admin only, update details or add update log entry
app.patch("/api/projects/:id", auth, adminOnly, async (req, res) => {
  const { id } = req.params;
  const { update_text, ...fields } = req.body;

  if (update_text) {
    const { error } = await supabase.from("updates").insert({ project_id: id, text: update_text });
    if (error) return res.status(500).json({ error: error.message });
  }

  if (Object.keys(fields).length > 0) {
    const { error } = await supabase.from("projects").update(fields).eq("id", id);
    if (error) return res.status(500).json({ error: error.message });
  }

  res.json({ ok: true });
});

// DELETE /api/projects/:id — admin only
app.delete("/api/projects/:id", auth, adminOnly, async (req, res) => {
  await supabase.from("updates").delete().eq("project_id", req.params.id);
  await supabase.from("files").delete().eq("project_id", req.params.id);
  const { error } = await supabase.from("projects").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

// GET /api/projects/:id/updates
app.get("/api/projects/:id/updates", auth, async (req, res) => {
  const { data, error } = await supabase
    .from("updates")
    .select("*")
    .eq("project_id", req.params.id)
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// ────────────────────────────────────────────
// FILES
// ────────────────────────────────────────────

// POST /api/projects/:id/files — admin uploads a file to Supabase Storage
app.post("/api/projects/:id/files", auth, adminOnly, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });

  const { id } = req.params;
  const { visible } = req.body; // "true" or "false"
  const filename = `${id}/${Date.now()}-${req.file.originalname}`;

  // Upload to Supabase Storage bucket "project-files"
  const { error: upErr } = await supabase.storage
    .from("project-files")
    .upload(filename, req.file.buffer, { contentType: req.file.mimetype });

  if (upErr) return res.status(500).json({ error: upErr.message });

  // Get public URL
  const { data: urlData } = supabase.storage.from("project-files").getPublicUrl(filename);

  // Save file record
  const { data, error } = await supabase.from("files").insert({
    project_id: id,
    name: req.file.originalname,
    size: req.file.size,
    url: urlData.publicUrl,
    storage_path: filename,
    visible: visible === "true"
  }).select().single();

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// PATCH /api/files/:id — toggle visibility
app.patch("/api/files/:id", auth, adminOnly, async (req, res) => {
  const { visible } = req.body;
  const { error } = await supabase.from("files").update({ visible }).eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

// DELETE /api/files/:id
app.delete("/api/files/:id", auth, adminOnly, async (req, res) => {
  const { data: file } = await supabase.from("files").select("storage_path").eq("id", req.params.id).single();
  if (file) await supabase.storage.from("project-files").remove([file.storage_path]);
  await supabase.from("files").delete().eq("id", req.params.id);
  res.json({ ok: true });
});

// ────────────────────────────────────────────
// CLIENTS (admin)
// ────────────────────────────────────────────

app.get("/api/clients", auth, adminOnly, async (req, res) => {
  const { data, error } = await supabase
    .from("users")
    .select("id, name, email, created_at")
    .eq("is_admin", false)
    .order("created_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// ────────────────────────────────────────────
// Serve frontend for all other routes
// ────────────────────────────────────────────
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Portal running on port ${PORT}`));
