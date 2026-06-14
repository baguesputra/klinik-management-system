import './src/config/env.js';
import app from './src/app.js';
import { env } from './src/config/env.js';
import { prisma } from './src/config/database.js';
import { redis } from './src/config/redis.js';

const PORT = env.PORT || 3000;

// ← start() di sini, SETELAH health check
const start = async () => {
  try {
    await prisma.$connect();
    console.log('✅ Database connected');

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📄 Swagger docs: http://localhost:${PORT}/api-docs`);
      console.log(`🌍 Environment: ${env.NODE_ENV}`);
    });

  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
};

start();