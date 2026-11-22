// src/modules/queue-display/queueDisplay.bus.js
import { EventEmitter } from 'events';

export const queueDisplayBus = new EventEmitter();
queueDisplayBus.setMaxListeners(100);

/**
 * Broadcast perubahan antrean poli atau farmasi ke seluruh klien SSE TV Display.
 */
export function emitQueueDisplayUpdate(payload) {
  queueDisplayBus.emit('update', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}
