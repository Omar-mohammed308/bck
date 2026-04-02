import express from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

// ── BADGES ──────────────────────────────────────────────────────────
export const badgesRouter = express.Router();
badgesRouter.get('/', authenticate, async (req,res) => {
  try { const { rows } = await query('SELECT * FROM badges WHERE user_id=$1 ORDER BY earned_date DESC',[req.user.id]); res.json(rows); }
  catch(e){ res.status(500).json({ error:'Failed' }); }
});
badgesRouter.post('/', authenticate, async (req,res) => {
  try {
    const { badge_type,badge_name,badge_description,badge_icon,badge_rarity } = req.body;
    const { rows } = await query(
      `INSERT INTO badges(user_id,badge_type,badge_name,badge_description,badge_icon,badge_rarity) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.user.id,badge_type,badge_name,badge_description,badge_icon,badge_rarity]
    );
    res.status(201).json(rows[0]);
  } catch(e){
    if (e.code==='23505') return res.status(409).json({ error:'Badge already earned' });
    res.status(500).json({ error:'Failed' });
  }
});

// ── GOALS ───────────────────────────────────────────────────────────
export const goalsRouter = express.Router();
goalsRouter.get('/', authenticate, async (req,res) => {
  try {
    const vals=[req.user.id]; let sql='SELECT * FROM goals WHERE user_id=$1';
    if (req.query.completed!==undefined){ sql+=` AND completed=$${vals.length+1}`; vals.push(req.query.completed==='true'); }
    if (req.query.goal_type){ sql+=` AND goal_type=$${vals.length+1}`; vals.push(req.query.goal_type); }
    sql+=' ORDER BY created_date DESC';
    const { rows } = await query(sql,vals); res.json(rows);
  } catch(e){ res.status(500).json({ error:'Failed' }); }
});
goalsRouter.post('/', authenticate, async (req,res) => {
  try {
    const { goal_type,title,description,target_value,deadline,reward_points } = req.body;
    const { rows } = await query(
      `INSERT INTO goals(user_id,goal_type,title,description,target_value,deadline,reward_points) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.user.id,goal_type,title,description,target_value,deadline||null,reward_points||0]
    );
    res.status(201).json(rows[0]);
  } catch(e){ res.status(500).json({ error:'Failed' }); }
});
goalsRouter.patch('/:id', authenticate, async (req,res) => {
  try {
    const { current_value,completed,completed_date } = req.body;
    const { rows } = await query(
      `UPDATE goals SET current_value=COALESCE($1,current_value),completed=COALESCE($2,completed),completed_date=COALESCE($3,completed_date),updated_date=NOW() WHERE id=$4 AND user_id=$5 RETURNING *`,
      [current_value,completed,completed_date,req.params.id,req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error:'Not found' });
    res.json(rows[0]);
  } catch(e){ res.status(500).json({ error:'Failed' }); }
});

// ── INTERVIEWS ──────────────────────────────────────────────────────
export const interviewsRouter = express.Router();
const I = (v,k)=>{ const ak=['evaluation_criteria','questions','strengths','weaknesses','recommendations']; return ak.includes(k)&&Array.isArray(v)?JSON.stringify(v):v; };
interviewsRouter.get('/', authenticate, async (req,res) => {
  try {
    const vals=[req.user.id]; let sql='SELECT * FROM interviews WHERE user_id=$1';
    if (req.query.completed!==undefined){ sql+=` AND completed=$${vals.length+1}`; vals.push(req.query.completed==='true'); }
    sql+=' ORDER BY created_date DESC';
    const { rows } = await query(sql,vals); res.json(rows);
  } catch(e){ res.status(500).json({ error:'Failed' }); }
});
interviewsRouter.post('/', authenticate, async (req,res) => {
  try {
    const { specialization,custom_scenario,custom_role,evaluation_criteria,questions } = req.body;
    const { rows } = await query(
      `INSERT INTO interviews(user_id,specialization,custom_scenario,custom_role,evaluation_criteria,questions) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.user.id,specialization,custom_scenario,custom_role,JSON.stringify(evaluation_criteria||[]),JSON.stringify(questions||[])]
    );
    res.status(201).json(rows[0]);
  } catch(e){ res.status(500).json({ error:'Failed' }); }
});
interviewsRouter.patch('/:id', authenticate, async (req,res) => {
  try {
    const allowed=['questions','score','feedback','strengths','weaknesses','recommendations','completed','adaptive_difficulty'];
    const sets=[],vals=[];
    for (const k of allowed) if (k in req.body){ sets.push(`${k}=$${vals.length+1}`); vals.push(I(req.body[k],k)); }
    if (!sets.length) return res.status(400).json({ error:'Nothing' });
    sets.push('updated_date=NOW()'); vals.push(req.params.id,req.user.id);
    const { rows } = await query(`UPDATE interviews SET ${sets.join(',')} WHERE id=$${vals.length-1} AND user_id=$${vals.length} RETURNING *`,vals);
    if (!rows.length) return res.status(404).json({ error:'Not found' });
    res.json(rows[0]);
  } catch(e){ res.status(500).json({ error:'Failed' }); }
});
