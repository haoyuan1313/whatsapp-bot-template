import express from 'express';
import whatsappRouter from './routes/whatsapp.js';

export function createApp() {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'CartHire WhatsApp webhook' });
  });
  app.use('/whatsapp', whatsappRouter);
  app.use('/api/twilio/webhook', whatsappRouter);
  return app;
}
