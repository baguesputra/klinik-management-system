// server.js
import './src/config/env.js';
import app from './src/app.js';
import { env } from './src/config/env.js';
import { prisma } from './src/config/database.js';
import { redis } from './src/config/redis.js';
import { logger } from './src/config/logger.js';

const PORT = env.PORT || 3000;

const start = async () => {
  try {
    await prisma.$connect();
    logger.info('✅ Database connected');

    const server = app.listen(PORT, '0.0.0.0', () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`📄 Swagger docs: http://localhost:${PORT}/api-docs`);
      logger.info(`🌍 Environment: ${env.NODE_ENV}`);
    });

    const shutdown = async (signal) => {
      logger.info(`${signal} received — shutting down gracefully...`);

      server.close(async () => {
        logger.info('🔌 HTTP server closed');

        try {
          await prisma.$disconnect();
          logger.info('🔌 Database disconnected');
        } catch (err) {
          logger.error('Error disconnecting database:', err);
        }

        try {
          await redis.quit();
          logger.info('🔌 Redis disconnected');
        } catch (err) {
          logger.error('Error disconnecting Redis:', err);
        }

        logger.info('👋 Shutdown complete');
        process.exit(0);
      });

      setTimeout(() => {
        logger.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 10_000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (err) {
    logger.error('❌ Failed to start server:', err);
    process.exit(1);
  }
};

start();