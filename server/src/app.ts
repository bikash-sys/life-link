import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import facilityRoutes from './routes/facility.routes.js';
import bloodComponentRoutes from './routes/bloodComponent.routes.js';
import bloodInventoryRoutes from './routes/bloodInventory.routes.js';
import medicineRoutes from './routes/medicine.routes.js';
import medicineInventoryRoutes from './routes/medicineInventory.routes.js';
import requestRoutes from './routes/request.routes.js';
import matchingRoutes from './routes/matching.routes.js';
import availabilityRoutes from './routes/availability.routes.js';
import sheetsRoutes from './routes/sheets.routes.js';
import { errorHandler } from './middleware/errorHandler.middleware.js';

// Load server/.env first so backend-specific Neon credentials take precedence over root .env
dotenv.config();
dotenv.config({ path: '../.env' });

const app = express();

// Trust Render / reverse-proxy headers (X-Forwarded-For, X-Forwarded-Proto)
app.set('trust proxy', 1);

function buildCorsOriginAllowlist(): string[] {
  const raw = [process.env.FRONTEND_URL, process.env.CORS_ORIGIN]
    .filter(Boolean)
    .join(',');
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

app.use(
  cors({
    origin: (origin, callback) => {
      const allowlist = buildCorsOriginAllowlist();
      // Allow non-browser / server-to-server / curl / same-origin requests with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowlist.includes('*') || allowlist.includes(normalizedOrigin)) {
        callback(null, true);
        return;
      }
      if (process.env.NODE_ENV !== 'production' && allowlist.length === 0) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));

// Health & Database Readiness Endpoints
const healthHandler = (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'LifeLink API',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
};

const readinessHandler = async (_req: Request, res: Response) => {
  const storageDriver = process.env.STORAGE_DRIVER || 'in-memory';
  if (storageDriver === 'postgres') {
    try {
      const { getPrismaClient } = await import('./db/prisma.js');
      const prisma = getPrismaClient();
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      res.status(503).json({
        status: 'error',
        service: 'LifeLink API',
        database: 'unreachable',
        timestamp: new Date().toISOString(),
      });
      return;
    }
  }
  res.status(200).json({
    status: 'ok',
    service: 'LifeLink API',
    database: storageDriver === 'postgres' ? 'connected' : 'in-memory',
    timestamp: new Date().toISOString(),
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.get('/api/health/ready', readinessHandler);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/facilities', facilityRoutes);
app.use('/api/blood-components', bloodComponentRoutes);
app.use('/api/blood-inventory', bloodInventoryRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/medicine-inventory', medicineInventoryRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/matching', matchingRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/sheets', sheetsRoutes);

// Catch-all 404 handler for unmapped routes
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    status: 'error',
    message: 'Endpoint not found',
  });
});

// Centralized Error Handler Middleware
app.use(errorHandler);

export default app;
