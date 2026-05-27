import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import hrRoutes from './modules/hr/routes/hrRoutes.js';
import { startAttendanceCron } from './modules/hr/services/attendanceCron.js';
import { ensureBootstrapAdmin } from './modules/hr/services/bootstrapAdmin.js';
import { migrateLegacyTaskStatuses } from './modules/hr/services/migrateTaskStatuses.js';

const app = express();
app.set('trust proxy', true);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));

app.use('/hr', hrRoutes);

const port = Number(process.env.PORT) || 4000;
const uri = process.env.MONGODB_URI;

if (!uri) {
  console.error('Missing MONGODB_URI');
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET');
  process.exit(1);
}

mongoose
  .connect(uri)
  .then(async () => {
    try {
      await migrateLegacyTaskStatuses();
    } catch (e) {
      console.error('[hr] Task status migration failed', e);
    }
    try {
      await ensureBootstrapAdmin();
    } catch (e) {
      console.error('[hr] Bootstrap admin failed', e);
    }
    startAttendanceCron();
    app.listen(port, () => {
      console.log(`Server listening on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection failed', err);
    process.exit(1);
  });
