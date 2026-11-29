import { createHash, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { articleSlugs } from '../scripts/article-slugs.mjs';
import publication from '../editorial/publication.json' with { type: 'json' };

const articles = articleSlugs(publication);
const digest = value => createHash('sha256').update(value).digest();
let schema;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const { article, moderate } = req.query;
  const connection = process.env.WRF_COMMENTS_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const secret = process.env.WRF_MODERATION_KEY;
  if (!connection || !secret) return res.status(503).json({ error: 'Discussion is temporarily unavailable.' });
  if (moderate === '1') {
    if (!timingSafeEqual(digest(req.headers.authorization || ''), digest('Bearer ' + secret))) {
      return res.status(401).json({ error: 'Enter your moderation key.' });
    }
  } else if (!articles.has(article)) {
    return res.status(404).json({ error: 'Article not found.' });
  }
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();

  try {
    const sql = neon(connection);
    schema ??= sql`CREATE TABLE IF NOT EXISTS wrf_comments (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      article text NOT NULL,
      name text NOT NULL,
      body text NOT NULL,
      source_hash text NOT NULL,
      status text NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now()
    )`.catch(error => { schema = undefined; throw error; });
    await schema;
    if (moderate === '1') {
      if (req.method === 'GET') {
        const comments = await sql`SELECT id, article, name, body FROM wrf_comments
          WHERE status = 'pending' ORDER BY id LIMIT 100`;
        return res.json({ comments });
      }
      const { id, status } = req.body || {};
      if (!/^\d{1,18}$/.test(String(id)) || !['approved', 'rejected'].includes(status)) {
        return res.status(400).json({ error: 'Choose a valid moderation action.' });
      }
      await sql`UPDATE wrf_comments SET status = ${status} WHERE id = ${id} AND status = 'pending'`;
      return res.json({ ok: true });
    }
    if (req.method === 'GET') {
      const comments = await sql`SELECT name, body FROM wrf_comments
        WHERE article = ${article} AND status = 'approved' ORDER BY id DESC LIMIT 100`;
      return res.json({ comments });
    }
    const { name, body, website } = req.body || {};
    if (typeof name !== 'string' || name.trim().length > 60 ||
        typeof body !== 'string' || !body.trim() || body.trim().length > 2000 || website) {
      return res.status(400).json({ error: 'Enter a valid comment of up to 2,000 characters.' });
    }
    const ip = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress || '';
    const source = digest(secret + '\0' + ip).toString('hex');
    const saved = await sql`INSERT INTO wrf_comments (article, name, body, source_hash)
      SELECT ${article}, ${name.trim() || 'Guest'}, ${body.trim()}, ${source}
      WHERE (SELECT count(*) FROM wrf_comments WHERE source_hash = ${source}
        AND created_at > now() - interval '15 minutes') < 5
      RETURNING id`;
    if (!saved.length) return res.status(429).json({ error: 'Please wait before submitting another comment.' });
    return res.status(201).json({ ok: true });
  } catch {
    return res.status(503).json({ error: 'Discussion is temporarily unavailable. Please try again later.' });
  }
}
