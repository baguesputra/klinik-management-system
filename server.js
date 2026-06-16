// server.js
import './src/config/env.js';
import app from './src/app.js';
import { env } from './src/config/env.js';
import { prisma } from './src/config/database.js';
import { redis } from './src/config/redis.js';

const PORT = env.PORT || 3000;

const start = async () => {
  try {
    await prisma.$connect();
    console.log('✅ Database connected');

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📄 Swagger docs: http://localhost:${PORT}/api-docs`);
      console.log(`🌍 Environment: ${env.NODE_ENV}`);
    });

    // ── Graceful Shutdown ──────────────────────────────
    const shutdown = async (signal) => {
      console.log(`\n${signal} received — shutting down gracefully...`);

      // Berhenti terima koneksi baru, tunggu yang sedang berjalan
      server.close(async () => {
        console.log('🔌 HTTP server closed');

        try {
          await prisma.$disconnect();
          console.log('🔌 Database disconnected');
        } catch (err) {
          console.error('Error disconnecting database:', err);
        }

        try {
          await redis.quit();
          console.log('🔌 Redis disconnected');
        } catch (err) {
          console.error('Error disconnecting Redis:', err);
        }

        console.log('👋 Shutdown complete');
        process.exit(0);
      });

      // Force shutdown kalau masih menggantung setelah 10 detik
      setTimeout(() => {
        console.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 10_000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
};

start();