// src/modules/queue-display/queueDisplay.routes.js
import { Router } from 'express';
import { queueDisplayController } from './queueDisplay.controller.js';

const router = Router();

// Endpoint publik read-only untuk TV Ruang Tunggu (tanpa JWT & tanpa data PII sensitif)
router.get('/', queueDisplayController.getSnapshot.bind(queueDisplayController));
router.get('/stream', queueDisplayController.stream.bind(queueDisplayController));

export default router;
