# MYLES PORTAL — Setup Guide
# Takes about 30-45 minutes total, everything is free

---

## STEP 1 — Supabase (your database)

1. Go to https://supabase.com and create a free account
2. Click "New Project" — name it "myles-portal", pick a region close to you (EU West)
3. Set a database password and save it somewhere safe
4. Wait ~2 minutes for it to spin up

### Create the database tables
1. In your Supabase project, click "SQL Editor" in the left sidebar
2. Click "New Query"
3. Copy the entire contents of `schema.sql` and paste it in
4. Click "Run"
5. You should see "Success" — your tables are created

### Set your admin password
The schema.sql file creates your admin account with the password "password"
You need to change this:
1. Go to https://bcrypt-generator.com
2. Enter your real password, set rounds to 10, click Generate
3. Copy the hash it gives you
4. In Supabase SQL Editor, run:
   UPDATE users SET password_hash = 'YOUR_HASH_HERE' WHERE email = 'admin@mylesarko.com';

### Create the storage bucket
1. In Supabase, click "Storage" in the left sidebar
2. Click "New bucket"
3. Name it exactly: project-files
4. Toggle it to PUBLIC
5. Click "Create bucket"

### Get your API keys
1. In Supabase, click "Settings" → "API"
2. Copy "Project URL" — this is your SUPABASE_URL
3. Copy "service_role" key (under Project API keys) — this is your SUPABASE_SERVICE_KEY
   ⚠️  Keep the service_role key secret — never put it in public code

---

## STEP 2 — Deploy to Vercel

1. Go to https://vercel.com and create a free account (sign up with GitHub)
2. Install Vercel CLI on your computer:
   npm install -g vercel
3. Open Terminal/Command Prompt, navigate to this folder:
   cd path/to/myles-portal
4. Run:
   vercel
5. Follow the prompts — say Yes to everything, use default settings
6. When it asks for environment variables, skip for now (we'll add them next)

### Add environment variables in Vercel
1. Go to https://vercel.com/dashboard
2. Click your myles-portal project
3. Go to "Settings" → "Environment Variables"
4. Add these one by one:

   Name: SUPABASE_URL
   Value: (your Supabase Project URL)

   Name: SUPABASE_SERVICE_KEY
   Value: (your Supabase service_role key)

   Name: JWT_SECRET
   Value: (make up a long random string, e.g. "myles-portal-secret-2024-xk92mq")

5. Click "Save" after each one
6. Go to "Deployments" and click "Redeploy" to pick up the new variables

---

## STEP 3 — Custom subdomain (portal.mylesarko.com)

1. In Vercel, go to your project → "Settings" → "Domains"
2. Type: portal.mylesarko.com and click "Add"
3. Vercel will show you a DNS record to add — it'll look like:
   Type: CNAME
   Name: portal
   Value: cname.vercel-dns.com

4. Log into wherever you bought mylesarko.com (GoDaddy, Namecheap, etc.)
5. Go to DNS settings and add that CNAME record
6. Wait 5-30 minutes for it to propagate
7. Vercel handles the SSL certificate automatically — no action needed

---

## STEP 4 — Add portal link to Shopify

1. In Shopify Admin, go to "Online Store" → "Navigation"
2. Click your main menu
3. Click "Add menu item"
4. Label: "Client Portal"
5. Link: https://portal.mylesarko.com
6. Save

---

## STEP 5 — Test it

1. Go to https://portal.mylesarko.com
2. Log in with: admin@mylesarko.com and your password
3. You should see the admin dashboard
4. Click "Add Project", fill in client details, add a project
5. Log out, log back in with the client credentials you just set
6. Client should see their project with progress bar

---

## Day-to-day use

### Adding a new client project
1. Log in as admin
2. Click "Add Project"
3. Fill in: project name, client name, their email, set them a password, start date, due date
4. Click "Add Project"
5. Email the client their login details manually

### Posting updates
1. Log in as admin
2. Click "Manage" on the project
3. Type your update in the box, click "Post"
4. Client sees it instantly next time they log in

### Uploading files
1. In the project manage view, scroll to "Upload File"
2. Select the file(s)
3. Tick "Visible to Client" if you want them to see it now
4. Click "Upload"
5. You can toggle visibility on/off at any time

### Making files visible/hidden
- In the file list, each file has a "HIDDEN" or "VISIBLE" button
- Click to toggle — client sees it immediately after you switch to VISIBLE

---

## Folder structure
myles-portal/
├── server.js          ← backend (don't need to touch after setup)
├── schema.sql         ← run once in Supabase
├── vercel.json        ← deployment config
├── package.json       ← dependencies
├── .env.example       ← copy this to .env for local testing
├── SETUP.md           ← this file
└── public/
    └── index.html     ← the full portal UI
