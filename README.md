# Faletti's Hotel – Security Management System

Gate passes, vehicle register, employee duty, admin section.

```
faletti-security/
├── api/index.js      Vercel serverless function (all /api/* requests)
├── server/           API code: routes, controllers, MongoDB, auth
├── public/           Website (HTML / CSS / JS, no build step)
├── scripts/          create-admin.js
├── test/             npm test
├── server.js         Local server (npm start)
├── vercel.json       Vercel settings
├── package.json
└── .env.example      Copy to .env for local run
```

One repo = one Vercel project. Website and API share the same address, so there is no CORS setup.

## Deploy: GitHub → Vercel

1. Push this folder to GitHub (the files above must be at the **repo root**; `.env` is git-ignored).
2. Vercel → Add New Project → import the repo.
   - **Root Directory:** leave empty (`./`)
   - **Framework Preset:** Other (build/output settings come from `vercel.json`)
3. Environment Variables (Settings → Environment Variables):

   | Name | Value |
   |---|---|
   | `MONGODB_URI` | your Atlas `mongodb+srv://...` string |
   | `MONGODB_DB` | `faletti_security_new` |
   | `JWT_SECRET` | long random text (required on Vercel) |
   | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | first admin login |

4. Atlas → Network Access → allow `0.0.0.0/0`.
5. Deploy. Check `https://YOUR-APP.vercel.app/api/health` → `{"status":"ok"}`, then open `/`.

Every `git push` redeploys automatically.

## Run locally

```
npm install
cp .env.example .env     # set MONGODB_URI
npm start                # http://localhost:3000
```
Default admin: `admin@faletti.com` / `Admin@123` (change in `.env` before first start).
