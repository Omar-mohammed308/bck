import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

dotenv.config();

import authRoutes        from './routes/auth.js';
import profileRoutes     from './routes/profile.js';
import taskRoutes        from './routes/tasks.js';
import submissionRoutes  from './routes/submissions.js';
import reviewRoutes      from './routes/reviews.js';
import engineeringRoutes from './routes/engineering.js';
import companyRoutes     from './routes/companies.js';
import { badgesRouter, goalsRouter, interviewsRouter } from './routes/misc.js';
import { uploadRouter, llmRouter } from './routes/upload_llm.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

/* ── Security ── */
app.use(helmet({ crossOriginResourcePolicy: { policy:'cross-origin' } }));

const allowedOrigins = (process.env.FRONTEND_URL||'').split(',').map(u=>u.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || process.env.NODE_ENV!=='production' || allowedOrigins.includes(origin)) cb(null,true);
    else cb(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true
}));

app.use(rateLimit({ windowMs:15*60_000, max:500 }));
app.use(express.json({ limit:'10mb' }));
app.use(express.urlencoded({ extended:true }));

/* ── Static uploads ── */
app.use('/uploads', express.static(path.join(__dirname,'../uploads')));

/* ── Health check ── */
app.get('/health', (_,res) => res.json({ ok:true, ts:new Date() }));

/* ── API Routes ── */
app.use('/api/auth',        authRoutes);
app.use('/api/profile',     profileRoutes);
app.use('/api/tasks',       taskRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/reviews',     reviewRoutes);
app.use('/api/engineering', engineeringRoutes);
app.use('/api/companies',   companyRoutes);
app.use('/api/badges',      badgesRouter);
app.use('/api/goals',       goalsRouter);
app.use('/api/interviews',  interviewsRouter);
app.use('/api/upload',      uploadRouter);
app.use('/api/llm',         llmRouter);

/* ── Error handler ── */
app.use((err,_req,res,_next) => {
  console.error(err.stack||err);
  res.status(err.status||500).json({ error:err.message||'Internal error' });
});

const PORT = process.env.PORT||3001;
app.listen(PORT, () => console.log(`🚀 Bitora backend running on port ${PORT}`));
