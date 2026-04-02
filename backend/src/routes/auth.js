import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
const r = express.Router();
const sign = u => jwt.sign({ id:u.id, email:u.email, role:u.role }, process.env.JWT_SECRET, { expiresIn:'30d' });

r.post('/register', async (req, res) => {
  try {
    const { email, password, full_name } = req.body;
    if (!email||!password||!full_name) return res.status(400).json({ error:'All fields required' });
    if (password.length < 6) return res.status(400).json({ error:'Password min 6 chars' });
    const ex = await query('SELECT id FROM users WHERE email=$1',[email.toLowerCase()]);
    if (ex.rows.length) return res.status(409).json({ error:'Email already registered' });
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await query(
      `INSERT INTO users(email,password_hash,full_name) VALUES($1,$2,$3) RETURNING id,email,full_name,role,created_date`,
      [email.toLowerCase(), hash, full_name]
    );
    res.status(201).json({ user:rows[0], token:sign(rows[0]) });
  } catch(e){ console.error(e); res.status(500).json({ error:'Registration failed' }); }
});

r.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email||!password) return res.status(400).json({ error:'Email and password required' });
    const { rows } = await query('SELECT * FROM users WHERE email=$1',[email.toLowerCase()]);
    if (!rows.length) return res.status(401).json({ error:'Invalid credentials' });
    if (!await bcrypt.compare(password, rows[0].password_hash)) return res.status(401).json({ error:'Invalid credentials' });
    const { password_hash, ...safe } = rows[0];
    res.json({ user:safe, token:sign(rows[0]) });
  } catch(e){ console.error(e); res.status(500).json({ error:'Login failed' }); }
});

r.get('/me', authenticate, async (req, res) => {
  try {
    const { rows } = await query('SELECT id,email,full_name,role,created_date FROM users WHERE id=$1',[req.user.id]);
    if (!rows.length) return res.status(404).json({ error:'Not found' });
    res.json(rows[0]);
  } catch(e){ console.error(e); res.status(500).json({ error:'Failed' }); }
});
export default r;
