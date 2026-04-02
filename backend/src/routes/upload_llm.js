import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';

// ── UPLOAD ──────────────────────────────────────────────────────────
export const uploadRouter = express.Router();
const storage = multer.diskStorage({
  destination: (_req,_f,cb) => { const d=path.resolve('uploads'); if(!fs.existsSync(d))fs.mkdirSync(d,{recursive:true}); cb(null,d); },
  filename:    (_req,f,cb) => cb(null,`${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(f.originalname).toLowerCase()}`)
});
const upload = multer({ storage, limits:{fileSize:10*1024*1024} });
uploadRouter.post('/', authenticate, upload.single('file'), (req,res) => {
  if (!req.file) return res.status(400).json({ error:'No file' });
  const base = process.env.BASE_URL||`http://localhost:${process.env.PORT||3001}`;
  res.json({ file_url:`${base}/uploads/${req.file.filename}` });
});

// ── LLM PROXY ───────────────────────────────────────────────────────
export const llmRouter = express.Router();
const llmLimit = rateLimit({ windowMs:60_000, max:30, message:{ error:'Too many AI requests' } });
llmRouter.post('/invoke', authenticate, llmLimit, async (req,res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error:'prompt required' });
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return res.status(503).json({ error:'AI not configured' });

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method:'POST',
      headers:{
        'Authorization':`Bearer ${key}`,
        'Content-Type':'application/json',
        'HTTP-Referer': process.env.FRONTEND_URL||'https://bitora.app',
        'X-Title':'Bitora'
      },
      body: JSON.stringify({
        model:'meta-llama/llama-3.3-70b-instruct',
        messages:[{ role:'user', content:prompt }],
        temperature:0.7,
        max_tokens:4096
      })
    });

    if (!response.ok) { const t=await response.text(); console.error('OpenRouter:',t); return res.status(502).json({ error:'AI failed' }); }
    const result = await response.json();
    let content = result.choices[0].message.content;
    content = content.replace(/```json\n?/g,'').replace(/```\n?/g,'').trim();
    const m = content.match(/\{[\s\S]*\}/);
    if (m) content = m[0];
    try { res.json(JSON.parse(content)); } catch { res.json({ raw:content }); }
  } catch(e){ console.error('LLM error:',e); res.status(500).json({ error:'AI failed' }); }
});
