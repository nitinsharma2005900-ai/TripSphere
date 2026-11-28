import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { operations } from './routes/operations.routes';
import { redis } from './services/jobService';
import { features } from './routes/features.routes';
import { unitOfWork } from './middleware/unitOfWork';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { requestIdMiddleware, errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
import propertyRoutes from './routes/property.routes';
import inventoryRoutes from './routes/inventory.routes';
import reservationRoutes from './routes/reservation.routes';
import { supportRouter, adminRouter } from './routes/admin.routes';
import { db } from './db/postgres';

export const app = express();

app.use(cors({
  origin: (origin, cb) => cb(null, !origin || (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').includes(origin)),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id']
}));

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json', limit: '32kb' }));
app.use(express.json({ limit: '64kb' }));
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: process.env.NODE_ENV === 'test' ? 1000 : 60, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use(requestIdMiddleware);
const openapi = JSON.parse(readFileSync(join(__dirname, '../../../docs/openapi/openapi-core.json'), 'utf8'));
app.get('/openapi.json', (req,res) => res.json(openapi));
app.use('/docs', (req: Request,res: Response,next: NextFunction) => { res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"); next(); }, swaggerUi.serve, swaggerUi.setup(openapi));


// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'UP',
    service: 'core-api',
    postgres: db.isPostgresActive ? 'CONNECTED' : 'IN_MEMORY_FALLBACK',
    isolation: db.isolation,
    timestamp: new Date().toISOString()
  });
});

app.get('/ready', async (req, res) => {
  const components: Record<string,string> = {};
  try { await db.query('SELECT 1'); components.postgres = 'UP'; } catch { components.postgres = 'DOWN'; }
  try { components.redis = redis ? await redis.ping() : 'NOT_CONFIGURED'; } catch { components.redis = 'DOWN'; }
  try { const r = await fetch(`${process.env.PRICING_SERVICE_URL || 'http://localhost:8000'}/health`, { signal: AbortSignal.timeout(5000) }); components.pricing = r.ok ? 'UP' : 'DOWN'; } catch { components.pricing = 'DOWN'; }
  const ready = components.postgres === 'UP' && components.pricing === 'UP' && components.redis !== 'DOWN';
  res.status(ready ? 200 : 503).json({ status: ready ? 'READY' : 'NOT_READY', components, paymentProvider: 'sandbox', hotelInventory: 'synthetic', emailProvider: 'in-app only' });
});
app.use('/api/v1', unitOfWork);

// API Routes
app.use('/api/v1', operations);
app.use('/api/v1', features);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/properties', propertyRoutes);
app.use('/api/v1/inventory', inventoryRoutes);
app.use('/api/v1/reservations', reservationRoutes);
app.use('/api/v1/support', supportRouter);
app.use('/api/v1/admin', adminRouter);

app.use((req, res) => res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found.' } }));

// Global Error Handler
app.use(errorHandler);
