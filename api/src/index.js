import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { migrate } from './db.js';
import { router as analyticsRouter } from './routes/analytics.js';
import { startScheduledSync } from './cron.js';

migrate();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', analyticsRouter);

const port = Number(process.env.API_PORT || 3210);
app.listen(port, () => {
  console.log(`[api] listening on :${port}`);
  startScheduledSync();
});
