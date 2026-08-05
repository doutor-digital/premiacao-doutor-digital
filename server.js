import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, initSchema } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: '256kb' }));

const VALID_UNITS = new Set([
  'parauapebas', 'balsas', 'acailandia', 'araguaina',
  'maraba', 'imperatriz', 'canaa', 'porto',
]);
const MES_MIN = '2026-04';
const MES_RE = /^\d{4}-\d{2}$/;

const validMes = (m) => typeof m === 'string' && MES_RE.test(m) && m >= MES_MIN;
const validUid = (u) => VALID_UNITS.has(u);

function rowToUnit(r) {
  return {
    fat: Number(r.fat),
    canc: Number(r.canc),
    consUni: r.cons_uni,
    unitV4: r.unit_v4,
    dc: r.dc || {},
  };
}

// Além de ser o healthcheck do Swarm (é ele que decide se o container novo
// assume o lugar do antigo), devolve o commit da imagem — é assim que se
// confirma qual versão está de fato no ar depois de um deploy.
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, commit: process.env.GIT_SHA || 'dev' });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Retorna os dados de TODAS as unidades em um mês — usado pela tela home.
app.get('/api/months/:mes', async (req, res, next) => {
  try {
    const { mes } = req.params;
    if (!validMes(mes)) return res.status(400).json({ error: 'mes inválido' });
    const { rows } = await pool.query(
      'SELECT unit_id, fat, canc, cons_uni, unit_v4, dc FROM unit_months WHERE mes = $1',
      [mes],
    );
    const out = {};
    for (const r of rows) out[r.unit_id] = rowToUnit(r);
    res.json(out);
  } catch (e) { next(e); }
});

// Retorna os dados de uma única unidade em um mês.
app.get('/api/units/:uid/months/:mes', async (req, res, next) => {
  try {
    const { uid, mes } = req.params;
    if (!validUid(uid)) return res.status(400).json({ error: 'unidade inválida' });
    if (!validMes(mes)) return res.status(400).json({ error: 'mes inválido' });
    const { rows } = await pool.query(
      'SELECT fat, canc, cons_uni, unit_v4, dc FROM unit_months WHERE unit_id = $1 AND mes = $2',
      [uid, mes],
    );
    if (rows.length === 0) {
      return res.json({ fat: 0, canc: 0, consUni: 0, unitV4: false, dc: {} });
    }
    res.json(rowToUnit(rows[0]));
  } catch (e) { next(e); }
});

// Upsert dos dados de uma unidade em um mês.
app.put('/api/units/:uid/months/:mes', async (req, res, next) => {
  try {
    const { uid, mes } = req.params;
    if (!validUid(uid)) return res.status(400).json({ error: 'unidade inválida' });
    if (!validMes(mes)) return res.status(400).json({ error: 'mes inválido' });

    const b = req.body || {};
    const fat = Math.max(0, Number(b.fat) || 0);
    const canc = Math.max(0, Number(b.canc) || 0);
    const consUni = Math.max(0, Math.floor(Number(b.consUni) || 0));
    const unitV4 = !!b.unitV4;
    const dc = (b.dc && typeof b.dc === 'object' && !Array.isArray(b.dc)) ? b.dc : {};

    await pool.query(
      `INSERT INTO unit_months (unit_id, mes, fat, canc, cons_uni, unit_v4, dc, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, now())
       ON CONFLICT (unit_id, mes) DO UPDATE SET
         fat        = EXCLUDED.fat,
         canc       = EXCLUDED.canc,
         cons_uni   = EXCLUDED.cons_uni,
         unit_v4    = EXCLUDED.unit_v4,
         dc         = EXCLUDED.dc,
         updated_at = now()`,
      [uid, mes, fat, canc, consUni, unitV4, JSON.stringify(dc)],
    );

    res.json({ ok: true });
  } catch (e) { next(e); }
});

app.delete('/api/units/:uid/months/:mes', async (req, res, next) => {
  try {
    const { uid, mes } = req.params;
    if (!validUid(uid)) return res.status(400).json({ error: 'unidade inválida' });
    if (!validMes(mes)) return res.status(400).json({ error: 'mes inválido' });
    await pool.query(
      'DELETE FROM unit_months WHERE unit_id = $1 AND mes = $2',
      [uid, mes],
    );
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Serve o front.html na raiz (e qualquer outro asset estático que venha a existir).
app.use(express.static(__dirname, { index: 'front.html' }));

app.use((err, _req, res, _next) => {
  console.error('[api] erro:', err);
  res.status(500).json({ error: 'erro interno', detail: err.message });
});

const port = Number(process.env.PORT) || 3000;

initSchema()
  .then(() => {
    app.listen(port, () => {
      console.log(`[api] ouvindo em http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('[api] falha ao iniciar schema:', err.message);
    console.error('Verifique se o DATABASE_URL está correto no .env');
    process.exit(1);
  });
