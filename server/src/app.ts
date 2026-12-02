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

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  })
);

app.use(express.json());

// Health Check Endpoints
const healthHandler = (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'LifeLink API',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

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
