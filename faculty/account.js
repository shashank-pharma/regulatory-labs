// Signing in, and everything only a signed-in person may ask of Supabase. The database rules in supabase/setup.sql decide who may do it:
// hiding a button or an address is not security.
import { SUPABASE_URL as BASE, SUPABASE_KEY as KEY } from '../config.js';
import { call, Trouble, COLS } from '../player/js/cloud.js';
export { ready } from '../player/js/cloud.js';
export const MAX = 50 * 1024 * 1024;

// The session lives only in this tab. A browser can bring a closed tab back with it, so only Sign out is sure
let ses = null; try { ses = JSON.parse(sessionStorage.getItem('films-faculty')); } catch { }
const keep = s => { ses = s; try { s ? sessionStorage.setItem('films-faculty', JSON.stringify(s)) : sessionStorage.removeItem('films-faculty'); } catch { } };
export const signedIn = () => !!ses, me = () => ses?.id;

const asMe = async (path, o) => call(path, { ...o, key: await token() });
const store = j => keep({ access: j.access_token, refresh: j.refresh_token, until: Date.now() + (j.expires_in - 60) * 1000, id: j.user.id });
let renewing = null; // two calls at once must not use the same refresh token twice
export async function token() {
  if (!ses) throw new Trouble(401, 'signed_out'); if (Date.now() < ses.until) return ses.access;
  renewing ||= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: ses.refresh } }).then(store).catch(e => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { keep(null); throw new Trouble(401, 'signed_out'); } throw e; }).finally(() => { renewing = null; });
  await renewing; return ses.access;
}
export const who = async () => (await asMe(`/rest/v1/faculty?select=full_name,role&user_id=eq.${me()}`))[0] || null;
export async function signIn(email, password) { store(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); let p; try { p = await who(); } catch (e) { await signOut(); throw e; } if (!p) { await signOut(); throw new Trouble(403, 'not_faculty'); } return p; }
export async function signOut() { try { if (ses) await asMe('/auth/v1/logout?scope=local', { method: 'POST' }); } catch { } keep(null); }

export const mine = role => asMe(`/rest/v1/videos?select=${COLS},created_by${role === 'admin' ? '' : `&created_by=eq.${me()}`}&order=created_at.desc`);
export const add = row => asMe('/rest/v1/videos', { method: 'POST', body: row, head: { Prefer: 'return=minimal' } });
const changed = r => { if (!r?.length) throw new Trouble(403, 'not_yours'); }, back = { Prefer: 'return=representation' };
export const change = async (id, row) => changed(await asMe(`/rest/v1/videos?id=eq.${id}&select=id`, { method: 'PATCH', body: row, head: back }));
export const dropFile = p => asMe('/storage/v1/object/videos', { method: 'DELETE', body: { prefixes: [p] } });
export async function remove(v) { changed(await asMe(`/rest/v1/videos?id=eq.${v.id}&select=id`, { method: 'DELETE', head: back })); if (v.file_path) await dropFile(v.file_path).catch(e => console.warn('The video is gone, its file is still stored', e)); }
export async function upload(file, step) {
  const key = await token(), path = `${me()}/${crypto.randomUUID()}.${file.type === 'video/webm' ? 'webm' : 'mp4'}`;
  await new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', `${BASE}/storage/v1/object/videos/${path}`); x.setRequestHeader('apikey', KEY); x.setRequestHeader('Authorization', 'Bearer ' + key); x.setRequestHeader('Content-Type', file.type); x.upload.onprogress = e => e.lengthComputable && step(e.loaded / e.total); x.onload = () => x.status < 300 ? ok() : no(new Trouble(x.status)); x.onerror = () => no(new Trouble(0, 'offline')); x.send(file); });
  return path;
}
