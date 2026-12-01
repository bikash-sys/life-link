import dotenv from 'dotenv';
import type { Express } from 'express';
import { seedDevelopmentDataIfEmpty } from './utils/devSeed.js';

dotenv.config({ path: '../.env' });

async function start() {
  const appModule = (await import('./app.js')) as unknown as {
    default: Express;
  };

  const app = appModule.default;
  const PORT = process.env.PORT || 5001;

  await seedDevelopmentDataIfEmpty();

  const server = app.listen(PORT, () => {
    console.log(`[LifeLink API] Server listening on port ${PORT}`);
    console.log(`[LifeLink API] Storage driver: ${process.env.STORAGE_DRIVER || 'in-memory'}`);
    console.log(`[LifeLink API] Health check: http://localhost:${PORT}/health`);
  });

  const shutdown = (signal: string) => {
    console.log(`[LifeLink API] Received ${signal}. Graceful shutdown initiated.`);
    server.close(() => {
      console.log('[LifeLink API] HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('[LifeLink API] Failed to start:', error);
  process.exit(1);
});