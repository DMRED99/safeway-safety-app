import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  handleDemoLogin,
  handleEmailStatus,
  handleLogin,
  handleLogout,
  handleMe,
  handleRequestOtp,
  handleUpdateProfile,
  handleVerifyOtp,
} from './api/_lib/authCore.js';
import sosHandler from './api/sos.js';
import ablyTokenHandler from './api/ably-token.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  // Mount the exact same serverless handlers used by Vercel under /api/*
  app.get('/api/auth/email-status', (req: Request, res: Response) => handleEmailStatus(req, res));
  app.post('/api/send-otp', (req: Request, res: Response) => {
    void handleRequestOtp(req, res);
  });
  app.post('/api/auth/request-otp', (req: Request, res: Response) => {
    void handleRequestOtp(req, res);
  });
  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    void handleVerifyOtp(req, res);
  });
  app.post('/api/auth/login', (req: Request, res: Response) => {
    void handleLogin(req, res);
  });
  app.post('/api/auth/demo', (req: Request, res: Response) => handleDemoLogin(req, res));
  app.get('/api/auth/me', (req: Request, res: Response) => handleMe(req, res));
  app.put('/api/auth/profile', (req: Request, res: Response) => {
    void handleUpdateProfile(req, res);
  });
  app.post('/api/auth/logout', (req: Request, res: Response) => handleLogout(req, res));
  app.all('/api/sos', (req: Request, res: Response) => {
    void sosHandler(req, res);
  });
  app.all('/api/ably-token', (req: Request, res: Response) => {
    void ablyTokenHandler(req, res);
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Error boundary middleware
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[SAFEWAY Server] Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAFEWAY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAFEWAY server:', err);
  process.exit(1);
});
