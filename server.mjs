import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

const app = express();
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), {
    immutable: true,
    maxAge: '1y',
  })
);
app.use('/assets', (_req, res) => {
  res.status(404).end();
});

app.use(
  express.static(distDir, {
    index: false,
    maxAge: '1h',
  })
);

app.get('*', (req, res) => {
  if (!fs.existsSync(indexHtmlPath)) {
    res.status(503).send('Build output not found. Run "npm run build" first.');
    return;
  }

  if (req.path.startsWith('/assets/')) {
    res.status(404).end();
    return;
  }

  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(indexHtmlPath);
});

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

app.listen(port, host, () => {
  console.log(`Swiggy SmartPlan listening on http://${host}:${port}`);
});
