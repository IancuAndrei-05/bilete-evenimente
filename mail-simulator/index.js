import { randomUUID } from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config({ path: path.join(import.meta.dirname, '../.env'), quiet: true });
const mode = process.env.MAIL_MODE ?? 'ok'; // ok, error, slow
const port = Number(process.env.MAIL_PORT ?? 4000);
const delivered = new Map(); // cheia de idempotenta -> mesajul

const app = express();
app.use(express.json());

app.post('/messages', async (req, res) => {
  const key = req.get('Idempotency-Key');
  const { to, subject, text } = req.body ?? {};
  if (!key || !to || !subject || !text) return res.status(400).json({ error: 'INVALID_MESSAGE' });
  if (mode === 'error') return res.status(503).json({ error: 'SERVICE_UNAVAILABLE' });
  if (mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 10_000));

  // aceeasi cheie trimisa de doua ori inseamna acelasi email
  if (!delivered.has(key)) {
    delivered.set(key, { messageId: randomUUID(), to, subject, text });
    console.log(`Email catre ${to}: ${subject}`);
  }
  res.status(202).json({ messageId: delivered.get(key).messageId });
});

app.get('/messages', (req, res) => res.json([...delivered.values()]));

app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Simulatorul de email ruleaza pe http://localhost:${port}, mod: ${mode}`);
});
