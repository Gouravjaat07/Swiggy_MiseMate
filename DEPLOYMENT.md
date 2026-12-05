# Deploying Swiggy SmartPlan

This project is a Vite + React single-page application preconfigured for **Vercel** and **Render** (both Static Site and Node Web Service).

## Requirements
- **Node.js 22** (pinned via `.node-version` and `package.json` `engines.node`)
- No environment variables or API keys are required to run the app.

## Deploy on Vercel
1. Import the repository into [Vercel](https://vercel.com/new).
2. Vercel automatically reads `vercel.json`:
   - **Framework**: Vite
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Click **Deploy**. SPA rewrites and immutable caching for `/assets/*` are configured automatically.

## Deploy on Render

### Option A: Static Site (Recommended — Blueprint)
1. In the [Render Dashboard](https://dashboard.render.com), choose **New → Blueprint** and connect the repository.
2. Render reads `render.yaml` automatically (`npm install && npm run build`, publishes `./dist`, SPA rewrite `/* -> /index.html`, Node 22).

### Option B: Node Web Service
If you prefer deploying as a Render Web Service:
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/healthz`

The production Express server (`server.mjs`) binds to `0.0.0.0:$PORT`, serves `dist/` with caching headers, exposes `/healthz`, and handles SPA routing fallback.
