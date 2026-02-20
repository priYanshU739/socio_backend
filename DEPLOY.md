# Deploying the SociaVR Backend

Your frontend is on **Vercel**. Deploy the backend to one of the options below, then point the frontend to it.

---

## Option 1: Railway (recommended)

1. **MongoDB in the cloud**  
   Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), get the connection string (e.g. `mongodb+srv://user:pass@cluster.mongodb.net/SociaVR_1`).

2. **Deploy on Railway**  
   - Go to [railway.app](https://railway.app) and sign in (e.g. GitHub).  
   - **New Project** → **Deploy from GitHub** → select your repo.  
   - Set **Root Directory** to `SociaVR/backend` (or the folder that contains `package.json` and `server.js`).  
   - Railway will detect Node and run `npm start`.  
   - After deploy, open **Settings** → **Networking** → **Generate Domain** to get a URL like `https://your-app.up.railway.app`.

3. **Environment variables** (Railway project → **Variables**):

   | Variable           | Value |
   |--------------------|--------|
   | `MONGODB_URI`      | Your Atlas connection string |
   | `JWT_SECRET`       | Same long secret as in `.env` |
   | `FRONTEND_ORIGIN`  | Your Vercel app URL, e.g. `https://your-app.vercel.app` |
   | `GOOGLE_CLIENT_ID` | Same as in `.env` |

   Do **not** commit `.env`; set these only in Railway.

4. **Frontend**  
   In the **Vercel** project (frontend):  
   - **Settings** → **Environment Variables** → add `VITE_API_URL` = `https://your-app.up.railway.app` (no trailing slash).  
   - Redeploy the frontend so the new API URL is used.

---

## Option 2: Render

1. **MongoDB Atlas**  
   Same as above; have your `MONGODB_URI` ready.

2. **Deploy on Render**  
   - Go to [render.com](https://render.com) and sign in.  
   - **New** → **Web Service** → connect your repo.  
   - **Root Directory**: `SociaVR/backend`.  
   - **Build Command**: `npm install`  
   - **Start Command**: `npm start`  
   - **Instance type**: Free (or paid if you need always-on).

3. **Environment variables** (Render dashboard → **Environment**):

   Same as Railway: `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_ORIGIN` (your Vercel URL), `GOOGLE_CLIENT_ID`.

4. **Frontend**  
   In Vercel, set `VITE_API_URL` to your Render URL (e.g. `https://your-app.onrender.com`) and redeploy.

---

## Option 3: Backend on Vercel (same repo as frontend)

Your repo has `api/[[...path]].js` that forwards to the Express app. To run the API on Vercel:

1. Deploy the **whole repo** (not only the `frontend` folder):
   - In Vercel, set **Root Directory** to the repo root (or leave empty).
   - Configure the frontend build (e.g. **Root Directory** = `frontend`, or a build command that builds the frontend and outputs to `frontend/dist`).
   - Ensure the `api` folder is at the **project root** Vercel uses (so `api/[[...path]].js` is found).

2. Add **Environment Variables** in Vercel:
   - `MONGODB_URI` (Atlas connection string)
   - `JWT_SECRET`
   - `FRONTEND_ORIGIN` or `CLIENT_ORIGIN` (your Vercel frontend URL)
   - `GOOGLE_CLIENT_ID`

3. Your frontend can then use the **same domain** for the API (e.g. `https://your-app.vercel.app/api/...`). In that case you can leave `VITE_API_URL` empty so the frontend calls the same origin.

**Note:** Pixel Streaming session endpoints will run as serverless; the “stub” response (VR only when running locally) is fine for a Vercel-only deployment.

---

## Summary

| Where you deploy backend | What to set in Vercel (frontend) |
|--------------------------|-----------------------------------|
| Railway                  | `VITE_API_URL` = `https://your-app.up.railway.app` |
| Render                   | `VITE_API_URL` = `https://your-app.onrender.com`   |
| Vercel (same project)    | `VITE_API_URL` = empty (same origin) or `https://your-app.vercel.app` |

Always use **MongoDB Atlas** (or another cloud MongoDB) in production; do not use `mongodb://127.0.0.1` on Railway/Render/Vercel.
