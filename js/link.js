// ===== SafeLink — comunicação entre os aparelhos =====
// Modo LOCAL: localStorage + BroadcastChannel (abas do mesmo navegador).
// Modo SUPABASE: tabela safezone_state (uma linha por "caminho" da sessão) +
// Realtime. Login por e-mail e senha. Ver supabase/schema.sql.
import { SUPABASE } from './config.js';

export const TS = { '.sv': 'timestamp' };
let mode = 'local', sid = '', role = '', forcedOff = false, onAuthCb = () => {}, bc = null;
let sb = null, authed = false, subscribed = false, channel = null;
const L = {}, C = [], cache = {};
const k = p => 'safezone:' + sid + ':' + p;
const online = () => navigator.onLine !== false;

function connected() { return mode === 'local' ? !forcedOff : (authed && subscribed && !forcedOff && online()); }
function emit(p, v) { cache[p] = v; for (const cb of L[p] || []) try { cb(v); } catch (e) { console.error(e); } }
function notify() { const c = connected(); for (const cb of C) try { cb(c); } catch (e) { console.error(e); } }
function resolve(v, ts) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const o = {}; for (const [a, x] of Object.entries(v)) o[a] = (x && x['.sv'] === 'timestamp') ? ts : x; return o;
}

// ----- modo local -----
function readLocal(p) { try { const s = localStorage.getItem(k(p)); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function writeLocal(p, v) {
  const r = resolve(v, Date.now());
  try { r === null ? localStorage.removeItem(k(p)) : localStorage.setItem(k(p), JSON.stringify(r)); } catch (e) {}
  if (bc) try { bc.postMessage({ p, v: r }); } catch (e) {}
  emit(p, r);
}
function startLocal() {
  mode = 'local';
  try { bc = new BroadcastChannel('safezone:' + sid); bc.onmessage = e => { if (!forcedOff && e.data && typeof e.data.p === 'string') emit(e.data.p, e.data.v); }; } catch (e) { bc = null; }
  window.addEventListener('storage', e => {
    const pre = k(''); if (forcedOff || !e.key || !e.key.startsWith(pre)) return;
    let v = null; try { v = e.newValue ? JSON.parse(e.newValue) : null; } catch (_) {}
    emit(e.key.slice(pre.length), v);
  });
  window.addEventListener('beforeunload', () => { if (!forcedOff) writeLocal('presence/' + role, { online: false, at: TS }); });
  onAuthCb('ok', 'modo local'); notify();
}

// ----- modo Supabase -----
async function refresh() {
  if (!sb || !authed) return;
  const { data, error } = await sb.from('safezone_state').select('path,value').eq('session', sid);
  if (error) { onAuthCb('error', 'Leitura negada: ' + error.message); return; }
  if (forcedOff) return;
  for (const r of data) emit(r.path, r.value);
}
function subscribe() {
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('safezone:' + sid)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'safezone_state', filter: 'session=eq.' + sid }, p => {
      if (forcedOff) return; const row = p.new; if (row && row.path) emit(row.path, row.value);
    })
    .subscribe(status => {
      const was = subscribed; subscribed = status === 'SUBSCRIBED'; notify();
      if (subscribed && !was) refresh();
    });
}
async function handleSession(s) {
  if (!s) { authed = false; subscribed = false; if (channel) { sb.removeChannel(channel); channel = null; } notify(); onAuthCb('login', ''); return; }
  if (authed) return;
  authed = true; subscribe(); notify(); onAuthCb('ok', s.user.email || s.user.id);
}
async function startSupabase() {
  try {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    // Login separado por perfil: no mesmo aparelho, Apontador e Puller podem usar usuários diferentes.
    sb = createClient(SUPABASE.url, SUPABASE.anonKey, { auth: { storageKey: 'safezone-auth-' + role } });
  } catch (e) { onAuthCb('error', 'Não foi possível carregar o Supabase. Verifique a internet.'); return; }
  sb.auth.onAuthStateChange((_ev, session) => { setTimeout(() => handleSession(session), 0); });
  const { data } = await sb.auth.getSession();
  handleSession(data.session);
}

export const SafeLink = {
  TS,
  now: () => Date.now(),
  get mode() { return mode; },
  get connected() { return connected(); },
  get session() { return sid; },
  start(o) {
    sid = o.session; role = o.role; onAuthCb = o.onAuth || onAuthCb;
    window.addEventListener('online', () => { notify(); if (mode === 'supabase') refresh(); });
    window.addEventListener('offline', notify);
    if (SUPABASE.url && SUPABASE.anonKey) { mode = 'supabase'; startSupabase(); } else startLocal();
  },
  on(p, cb) {
    (L[p] = L[p] || []).push(cb);
    if (mode === 'local') { if (!forcedOff) cb(readLocal(p)); }
    else if (p in cache) cb(cache[p]);
  },
  onConn(cb) { C.push(cb); },
  write(p, v) {
    if (!connected()) return Promise.reject(new Error('sem conexão'));
    if (mode === 'local') { writeLocal(p, v); return Promise.resolve(); }
    const value = resolve(v, Date.now());
    return sb.from('safezone_state').upsert({ session: sid, path: p, value, updated_at: new Date().toISOString() })
      .then(({ error }) => { if (error) throw error; emit(p, value); });
  },
  setOffline(off) {
    if (mode === 'local') {
      if (off && !forcedOff) writeLocal('presence/' + role, { online: false, at: TS });
      forcedOff = off; notify();
      if (!off) { writeLocal('presence/' + role, { online: true, at: TS }); for (const p of Object.keys(L)) emit(p, readLocal(p)); }
      return;
    }
    forcedOff = off; notify(); if (!off) refresh();
  },
  login(e, pw) { return sb.auth.signInWithPassword({ email: e, password: pw }).then(({ error }) => { if (error) throw error; }); },
  logout() { return mode === 'supabase' ? sb.auth.signOut({ scope: 'local' }) : Promise.resolve(); }  // só este perfil, neste aparelho
};
window.SafeLink = SafeLink;
