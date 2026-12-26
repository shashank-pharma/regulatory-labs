// Reads faculty videos from Supabase with plain fetch. Who may do what is decided by the database rules in supabase/setup.sql, not here.
import { SUPABASE_URL as BASE, SUPABASE_KEY as KEY } from '../../config.js';
export const ready = !!(BASE && KEY), COLS = 'id,subject_id,unit,title,note,youtube_id,file_path,is_shown,created_at';

export class Trouble extends Error { constructor(status, code) { super(code || String(status)); this.status = status; this.code = code; } }
export async function call(path, { method = 'GET', body, key, head = {} } = {}) { // key: what proves who is asking; without it the answer is the one for every visitor
  const h = { apikey: KEY, ...head }; if (body !== undefined) h['Content-Type'] = 'application/json'; if (key) h.Authorization = 'Bearer ' + key;
  let r; try { r = await fetch(BASE + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); } catch { throw new Trouble(0, 'offline'); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { }
  if (!r.ok) throw new Trouble(r.status, j?.error_code || j?.code); return j;
}
export const shown = subject => call(`/rest/v1/videos?select=${COLS}&is_shown=is.true&subject_id=eq.${subject}&order=unit.asc,created_at.asc`);
export async function fileUrl(p, key) { const j = await call(`/storage/v1/object/sign/videos/${p}`, { method: 'POST', body: { expiresIn: 10800 }, key }); return `${BASE}/storage/v1${j.signedURL}`; } // the bucket is private: this address works for 3 hours
