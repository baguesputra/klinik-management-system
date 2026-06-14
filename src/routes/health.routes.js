// src/routes/health.routes.js
import { Router } from 'express';
import { prisma } from '../config/database.js';
import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/', async (req, res) => {
  const start = Date.now();

  const checks = {
    database: 'ok',
    redis: 'ok',
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    checks.database = 'error';
  }

  try {
    await redis.ping();
  } catch {
    checks.redis = 'error';
  }

  const allOk = Object.values(checks).every(v => v === 'ok');

  res.status(allOk ? 200 : 503).json({
    status: allOk ? 'ok' : 'degraded',
    app: env.APP_NAME,
    version: 'v1',
    environment: env.NODE_ENV,
    uptime: `${Math.floor(process.uptime())}s`,
    timestamp: new Date().toISOString(),
    responseTime: `${Date.now() - start}ms`,
    services: checks,
  });
});

export default router;