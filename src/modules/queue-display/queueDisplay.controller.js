// src/modules/queue-display/queueDisplay.controller.js
import { queueDisplayBus } from './queueDisplay.bus.js';
import { queueDisplayService } from './queueDisplay.service.js';
import { ApiResponse } from '../../utils/ApiResponse.js';

export class QueueDisplayController {
  async getSnapshot(req, res, next) {
    try {
      const snapshot = await queueDisplayService.getSnapshot({
        date: req.query.date,
        poliCode: req.query.poli,
      });
      return ApiResponse.success(res, snapshot, 'Queue display snapshot retrieved');
    } catch (err) {
      next(err);
    }
  }

  async stream(req, res, next) {
    try {
      const date = req.query.date;
      const poliCode = req.query.poli;

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const writeEvent = (eventName, payload) => {
        if (res.writableEnded) return;
        res.write(`event: ${eventName}\n`);
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      const initialSnapshot = await queueDisplayService.getSnapshot({
        date,
        poliCode,
      });
      writeEvent('snapshot', initialSnapshot);

      const handleUpdate = async (trigger) => {
        try {
          const snapshot = await queueDisplayService.getSnapshot({
            date,
            poliCode,
          });
          writeEvent('update', { snapshot, trigger });
        } catch {
          // Abaikan error sesaat pada loop SSE; heartbeat tetap menjaga koneksi
        }
      };

      queueDisplayBus.on('update', handleUpdate);

      const heartbeat = setInterval(() => {
        if (!res.writableEnded) {
          res.write(': ping\n\n');
        }
      }, 25000);

      req.on('close', () => {
        clearInterval(heartbeat);
        queueDisplayBus.off('update', handleUpdate);
        if (!res.writableEnded) {
          res.end();
        }
      });
    } catch (err) {
      next(err);
    }
  }
}

export const queueDisplayController = new QueueDisplayController();
