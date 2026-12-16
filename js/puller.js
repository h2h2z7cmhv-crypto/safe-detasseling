// ===== Tela do operador da Puller =====
import { SESSION_ID, DEFAULTS, DEFAULT_CENTER } from './config.js';
import { SafeLink } from './link.js';
import * as G from './geo.js';
import { $, fmt, clockS, agoS, dirTxt, presenceOnline, startHeartbeat, registerSW, exportCSV, createMap, initTheme, createAlerter, RANK, flash } from './ui.js';
initTheme($('themeBtn'));

const st = { inside: null, lastPub: 0, rank: 0, cfg: null, crew: null, ackedSeq: null, dirChangedMs: 0, apPresence: null, src: 'real', gps: true, poor: false, machine: { x: null, y: 0, vy: 2, t: 0, acc: 5 }, fix: null, watch: null, gpsErr: '', ackAlert: false, lastKey: null, events: [], authOk: false, sound: false, audio: null, beepT: 0, wake: null };
const C = () => st.cfg || DEFAULTS;
const F = () => (st.cfg && st.cfg.field) || G.circleField(DEFAULT_CENTER, DEFAULTS.area, DEFAULTS.az);
const now = () => SafeLink.now();
const map = createMap($('map'), { label: 'VOCÊ · PULLER' });
const AL = createAlerter();

const TEXT = {
  outside: 'FORA DO LIMITE PREVENTIVO', warning: 'ATENÇÃO · TURMA PRÓXIMA', intervention: 'INTERVENÇÃO · TURMA MUITO PRÓXIMA', zone: 'CRÍTICO · ZONA DE EXCLUSÃO', onCrew: 'CRÍTICO · MÁQUINA NA FAIXA DA TURMA', rear: 'CRÍTICO · MÁQUINA NA RETAGUARDA DA TURMA',
  noAuth: 'NÃO CONECTADO · FAZER LOGIN', netOff: 'SEM CONEXÃO · TURMA NÃO ATUALIZADA', noCfg: 'AGUARDANDO CONFIGURAÇÃO DO CAMPO', gpsOff: 'GPS DESTE APARELHO INDISPONÍVEL', gpsPoor: 'PRECISÃO DO GPS INSUFICIENTE',
  noCrew: 'SEM POSIÇÃO DA TURMA', cfgChanged: 'CONFIGURAÇÃO ALTERADA · AGUARDANDO NOVA POSIÇÃO DA TURMA', crewStale: 'POSIÇÃO DA TURMA VENCIDA'
};
const UNKNOWN_SUB = 'Sem dados confiáveis: tratar como CRÍTICO. Não avançar em direção à turma; confirmar pelo rádio.';
const VOICE = { warning: 'Atenção. Turma a {d} metros.', intervention: 'Intervenção. Turma a {d} metros.', critical: 'Crítico. Zona de exclusão.', unknown: 'Sem dados da turma. Tratar como crítico.' };

function gpsFresh() { const m = st.machine; return st.gps && m.x !== null && m.t > 0 && (now() - m.t) / 1000 <= C().gpsValidity; }
function crewNow() {
  const cr = st.crew, c = C(); if (!cr || !st.cfg || cr.cfgVersion !== st.cfg.version) return null;
  const f = F(); return G.project(G.crew(cr.block, cr.dir, c.width, c.crewBlocks, f.D), (now() - cr.t) / 60000, c.crewRate, f.D);
}

function evaluate() {
  const c = C(), cr = st.crew, out = { valid: false, key: '', text: '', level: 'unknown', geo: null, crew: crewNow() };
  let k = null;
  if (!st.authOk) k = 'noAuth';
  else if (!SafeLink.connected) k = 'netOff';
  else if (!st.cfg) k = 'noCfg';
  else if (!gpsFresh()) k = 'gpsOff';
  else if (st.machine.acc > c.maxAcc) k = 'gpsPoor';
  else if (!cr) k = 'noCrew';
  else if (!out.crew) k = 'cfgChanged';
  else if ((now() - cr.t) / 60000 > c.crewValidity) k = 'crewStale';
  if (k) { out.key = k; out.text = TEXT[k]; return out; }
  const g = G.classify(st.machine.x, out.crew, { gpsAcc: st.machine.acc, margin: c.margin, reach: G.reachOf(c), critical: c.critical, intervention: c.intervention, warning: c.warning });
  out.valid = true; out.geo = g; out.level = g.level; out.key = g.reason; out.text = TEXT[g.reason]; return out;
}

function log(event, ev) {
  ev = ev || evaluate(); const cr = st.crew, c = C(), m = st.machine;
  st.events.unshift({ time: new Date().toLocaleString('pt-BR'), event, block: cr ? cr.block : '', dir: cr ? (cr.dir === 'right' ? 'Direita' : 'Esquerda') : '', seq: cr ? cr.seq : '', d: ev.valid ? ev.geo.d : null, dc: ev.valid ? ev.geo.dc : null, acc: m.acc, state: ev.text, mx: m.x, src: st.src, cfgv: st.cfg ? st.cfg.version : '', cf: c.cf, turma: c.turma, operador: c.operador, critical: c.critical, intervention: c.intervention, warning: c.warning });
  if (st.events.length > 2000) st.events.pop();
  const body = $('historyBody'); body.textContent = '';
  for (const e of st.events.slice(0, 300)) { const tr = document.createElement('tr'); for (const v of [e.time, e.event, e.block === '' ? '—' : e.block + ' · ' + e.dir, e.seq === '' ? '—' : e.seq, e.d === null ? '—' : fmt(e.d, 1), e.state]) { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); } body.appendChild(tr); }
  $('eventCount').textContent = '(' + st.events.length + ' eventos)';
}

// Recebimento da turma: descarta seq. menor (fora de ordem); confirma só se a configuração bate.
function onCrew(v) {
  if (!v) { st.crew = null; render(); return; }
  const cur = st.crew;
  if (cur && v.cfgVersion === cur.cfgVersion && v.seq < cur.seq) { log('Mensagem fora de ordem descartada · seq. ' + v.seq + ' (atual ' + cur.seq + ')'); return; }
  const isNew = !cur || v.seq !== cur.seq, dirChanged = !!cur && cur.dir !== v.dir;
  st.crew = v; if (dirChanged) st.dirChangedMs = Date.now();
  if (isNew) log('Turma recebida: bloco ' + v.block + ' · ' + (v.dir === 'right' ? 'Direita' : 'Esquerda') + ' · seq. ' + v.seq + (dirChanged ? ' · SENTIDO ALTERADO' : ''));
  sendAck(); render();
}
function sendAck() {
  const cr = st.crew; if (!cr || !st.cfg || cr.cfgVersion !== st.cfg.version || st.ackedSeq === cr.seq || !SafeLink.connected) return;
  const seq = cr.seq;
  SafeLink.write('crewAck', { seq, rx: SafeLink.TS }).then(() => { st.ackedSeq = seq; log('Confirmação de recebimento enviada · seq. ' + seq); render(); }).catch(e => log('Falha ao confirmar recebimento: ' + e.message));
}

// ----- posição desta máquina -----
function publishMachine() {
  const m = st.machine; if (!gpsFresh() || !SafeLink.connected || !st.authOk) return;
  st.lastPub = Date.now(); SafeLink.write('machine', { x: m.x, y: m.y, acc: m.acc, t: m.t, src: st.src }).catch(() => {});
}
function applyFix() {
  const p = st.fix; if (!p || st.src !== 'real') return;
  const q = G.gpsToField(p.coords.latitude, p.coords.longitude, F()), m = st.machine;
  m.x = q.x; m.y = q.y; m.acc = p.coords.accuracy; m.t = p.timestamp || Date.now();
}
function onFix(p) { st.fix = p; st.gpsErr = ''; applyFix(); if (Date.now() - st.lastPub > 900) publishMachine(); render(); }
function onFixErr(e) { st.gpsErr = e.code === 1 ? 'Permissão de localização negada. Ative em Ajustes > Privacidade > Serviços de Localização > Safari.' : 'GPS: ' + e.message; render(); }
const GEO_OPTS = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };
function startGPS() {
  if (!navigator.geolocation) { st.gpsErr = 'Este navegador não fornece GPS.'; return; }
  if (st.watch === null) st.watch = navigator.geolocation.watchPosition(onFix, onFixErr, GEO_OPTS);
}
function stopGPS() { if (st.watch !== null) { navigator.geolocation.clearWatch(st.watch); st.watch = null; } }
function setSource(src) {
  st.src = src; st.gps = true;
  if (src === 'real') { st.machine.x = null; startGPS(); applyFix(); log('Fonte da posição: GPS real'); }
  else { stopGPS(); const m = st.machine; m.x = .82 * F().D; m.y = 0; m.acc = st.poor ? 25 : 5; m.t = now(); log('Fonte da posição: simulação'); }
  render();
}
function simTick() {
  if (st.src !== 'sim' || !st.gps || st.machine.x === null) return;
  const m = st.machine, r = G.vRange(F(), m.x), lo = r ? r[0] * .9 : -50, hi = r ? r[1] * .9 : 50;
  m.y += m.vy * 2; if (m.y > hi) { m.y = hi; m.vy = -Math.abs(m.vy); } if (m.y < lo) { m.y = lo; m.vy = Math.abs(m.vy); }
  m.t = now();
}
function moveMachine(toward) {
  if (st.src !== 'sim') { log('Botões de movimento só funcionam na simulação'); render(); return; }
  if (!st.gps || st.machine.x === null) { log('GPS indisponível: posição não atualizada'); render(); return; }
  const sign = (st.crew ? st.crew.dir : 'right') === 'right' ? 1 : -1, m = st.machine, D = F().D;
  m.x = Math.max(0, Math.min(D, m.x + (toward ? -sign : sign) * 25)); m.t = now();
  log('Posição simulada: x = ' + fmt(m.x, 1) + ' m'); publishMachine(); render();
}

function render() {
  const ev = evaluate(), m = st.machine, cr = st.crew, c = C(), fresh = gpsFresh(), f = F();
  if (ev.key !== st.lastKey) {
    const r = RANK[ev.level], d = ev.valid ? fmt(Math.max(0, ev.geo.d), 0) : '';
    if (st.lastKey !== null && r > st.rank) { flash($('flash'), ev.level, ev.text); AL.say(VOICE[ev.level].replace('{d}', d)); }
    st.rank = r; st.lastKey = ev.key; st.ackAlert = false; log(ev.text, ev); $('ackMessage').textContent = ev.level === 'outside' ? 'Nenhum alerta ativo.' : 'Alerta ainda não confirmado.'; }
  $('banner').className = 'banner ' + (ev.level === 'outside' ? '' : ev.level); $('bannerText').textContent = ev.text; $('bannerSub').textContent = ev.level === 'unknown' ? UNKNOWN_SUB : ev.level === 'outside' ? 'Não é liberação. Manter os procedimentos de segurança vigentes.' : 'Turma a ' + fmt(Math.max(0, ev.geo.d), 0) + ' m · conservadora ' + fmt(Math.max(0, ev.geo.dc), 0) + ' m';
  const apOff = st.authOk && SafeLink.connected && st.apPresence && !presenceOnline(st.apPresence);
  const dc = st.dirChangedMs && (Date.now() - st.dirChangedMs) < 60000 && cr, da = $('dirAlert');
  da.style.display = apOff || dc ? 'block' : 'none';
  da.textContent = apOff ? '⚠ APONTADOR DESCONECTADO desde ' + clockS(st.apPresence.at) + ' · a turma não está sendo atualizada' : dc ? '⚠ SENTIDO DA TURMA ALTERADO às ' + new Date(st.dirChangedMs).toLocaleTimeString('pt-BR') + ' · agora ' + dirTxt(cr.dir) : '';
  if (ev.valid) {
    const g = ev.geo; $('distanceText').textContent = fmt(g.d, 0) + ' m';
    $('consText').textContent = g.d <= 0 ? 'Máquina na faixa da turma ou atrás dela.' : 'Conservadora (GPS ± ' + fmt(m.acc, 1) + ' m, meia largura da Puller ' + fmt(G.reachOf(c), 1) + ' m): ' + fmt(g.dc, 0) + ' m' + (ev.crew.adv > .05 ? ' · frente projetada +' + fmt(ev.crew.adv, 1) + ' m' : '');
  } else { $('distanceText').textContent = '—'; $('consText').textContent = 'Sem cálculo válido.'; }
  $('crewInfo').textContent = cr ? 'Bloco ' + cr.block + ' · ' + dirTxt(cr.dir) + ' · seq. ' + cr.seq : '—';
  $('crewTime').textContent = cr ? clockS(cr.t) + ' · ' + agoS(cr.t) : '—'; $('crewTime').className = ev.key === 'crewStale' ? 'bad' : '';
  const outF = fresh && (m.x < 0 || m.x > f.D);
  // Entrada no pivô: principal causa de quase-acidente (turma pega desprevenida).
  if (fresh) { const vr = G.vRange(f, m.x), inside = !outF && !!vr && m.y >= vr[0] && m.y <= vr[1];
    if (st.inside === false && inside) { log('Puller ENTROU no pivô'); flash($('flash'), 'warning', 'ENTRANDO NO PIVÔ · AVISE A TURMA PELO RÁDIO'); AL.pattern('warning'); AL.say('Entrando no pivô. Avise a turma pelo rádio.'); }
    else if (st.inside === true && !inside) log('Puller saiu do pivô');
    st.inside = inside; }
  $('gpsInfo').textContent = fresh ? '± ' + fmt(m.acc, 1) + ' m · ' + agoS(m.t) + (st.src === 'sim' ? ' · simulado' : '') + (outF ? ' · fora do pivô' : '') : 'Indisponível';
  $('gpsInfo').className = !fresh || m.acc > c.maxAcc ? 'bad' : 'ok';
  const on = SafeLink.connected && st.authOk;
  $('netInfo').textContent = on ? '● Conectado' : '● Sem conexão'; $('netInfo').className = on ? 'ok' : 'bad';
  const ap = st.apPresence, aOn = presenceOnline(ap);
  $('apInfo').textContent = !ap ? '—' : aOn ? '● Online' : '● Desconectado ' + clockS(ap.at); $('apInfo').className = aOn ? 'ok' : 'bad';
  $('identity').textContent = [c.cf ? 'CF ' + c.cf : '', c.turma, c.operador].filter(Boolean).join(' / ') || 'Não identificado';
  $('ackButton').disabled = ev.level === 'outside' || st.ackAlert;
  $('realBtn').classList.toggle('active', st.src === 'real'); $('simBtn').classList.toggle('active', st.src === 'sim');
  $('simTools').style.display = st.src === 'sim' ? '' : 'none';
  $('gpsMsg').textContent = st.src === 'real' ? (st.gpsErr || (st.fix ? 'Última leitura ' + agoS(st.fix.timestamp) + ' · ± ' + fmt(st.fix.coords.accuracy, 1) + ' m' : 'Aguardando a primeira leitura do GPS… (aceite a permissão de localização)')) : 'Posição simulada por botões.';
  $('gpsBtn').textContent = st.gps ? 'Simular perda de GPS' : 'Restabelecer GPS';
  $('accBtn').textContent = st.poor ? 'Restaurar precisão (± 5 m)' : 'Degradar precisão (± 25 m)';
  $('connBtn').textContent = SafeLink.connected || !st.authOk ? 'Simular perda de conexão' : 'Restabelecer conexão';
  $('logoutBtn').style.display = SafeLink.mode === 'supabase' ? '' : 'none';
  const badge = $('linkBadge'); badge.textContent = (SafeLink.mode === 'supabase' ? 'SUPABASE' : 'LOCAL') + ' · ' + SESSION_ID + (on ? ' · ONLINE' : ' · OFFLINE'); badge.classList.toggle('off', !on);
  $('legendRadius').textContent = 'Exclusão ' + fmt(c.critical) + ' m';
  const lastKnown = ev.crew;
  map.draw({ field: f, crew: lastKnown, critical: c.critical, dim: !ev.valid, ghostX: null, machine: fresh ? m : null, overlay: ev.valid ? '' : ev.text, dir: lastKnown ? (lastKnown.sign === 1 ? 'AVANÇO DA TURMA →' : '← AVANÇO DA TURMA') + (ev.valid ? '' : ' · NÃO CONFIÁVEL') : 'SEM POSIÇÃO DA TURMA' });
  return ev;
}

function onAuth(state, msg) {
  st.authOk = state === 'ok';
  $('userBar').hidden = !(SafeLink.mode === 'supabase' && st.authOk);
  if (state === 'ok') $('userEmail').textContent = msg;
  $('loginCard').classList.toggle('show', SafeLink.mode === 'supabase' && !st.authOk);
  $('lgMsg').textContent = state === 'error' ? msg : '';
  log(state === 'ok' ? 'Sessão iniciada · ' + msg : state === 'login' ? 'Aguardando login' : 'Erro · ' + msg); render();
}

// ----- som e tela ligada (Web Audio + Wake Lock; exigem toque do usuário) -----
// Ao voltar para o app, religa o GPS (o iPhone pausa a localização em segundo plano).
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.src === 'real') { stopGPS(); startGPS(); } });

let tickN = 0;
function tick() {
  simTick(); tickN++;
  if (st.src === 'real' && st.watch !== null && (!st.fix || Date.now() - (st.fix.timestamp || 0) > 4000)) navigator.geolocation.getCurrentPosition(onFix, () => {}, GEO_OPTS);
  if (Date.now() - st.lastPub > 900) publishMachine();
  const ev = render(); if (!AL.on) return; st.beepT++;
  // Crítico real toca sempre; os demais param depois de "Ciente" (voltam se o nível mudar).
  if (ev.level === 'critical') AL.pattern('critical');
  else if (st.ackAlert) return;
  else if (ev.level === 'unknown' && st.beepT % 2 === 0) AL.pattern('critical');
  else if (ev.level === 'intervention' && st.beepT % 2 === 0) AL.pattern('intervention');
  else if (ev.level === 'warning' && st.beepT % 5 === 0) AL.pattern('warning');
}
$('soundBtn').addEventListener('click', async () => {
  if (AL.on) { await AL.disable(); $('soundBtn').textContent = 'Ativar som, voz e tela ligada'; $('soundState').textContent = 'Som e voz desativados.'; log('Som desativado'); return; }
  try { const wl = await AL.enable(); $('soundBtn').textContent = 'Desativar som e voz'; $('soundState').textContent = 'Som e voz ativos · ' + wl + '. Mantenha o app aberto e a tela acesa.'; log('Som e voz ativados · ' + wl); }
  catch (e) { $('soundState').textContent = 'Não foi possível ativar o som: ' + e.message; }
});
$('flash').addEventListener('click', () => $('flash').classList.remove('show'));

$('ackButton').addEventListener('click', () => { const ev = evaluate(); if (ev.level !== 'outside' && !st.ackAlert) { st.ackAlert = true; log('Ciência do operador: ' + ev.text, ev); $('ackMessage').textContent = 'Ciência registrada às ' + new Date().toLocaleTimeString('pt-BR') + '. O alerta permanece.'; render(); } });
$('realBtn').addEventListener('click', () => setSource('real'));
$('simBtn').addEventListener('click', () => setSource('sim'));
$('closerBtn').addEventListener('click', () => moveMachine(true));
$('fartherBtn').addEventListener('click', () => moveMachine(false));
$('gpsBtn').addEventListener('click', () => { st.gps = !st.gps; if (st.gps) { st.machine.t = now(); log('GPS restabelecido (simulado)'); publishMachine(); } else log('Perda de GPS simulada · posição deixa de ser enviada'); render(); });
$('accBtn').addEventListener('click', () => { st.poor = !st.poor; st.machine.acc = st.poor ? 25 : 5; log('Precisão simulada: ± ' + st.machine.acc + ' m'); publishMachine(); render(); });
$('connBtn').addEventListener('click', () => { const off = SafeLink.connected; SafeLink.setOffline(off); log(off ? 'Perda de conexão simulada (este aparelho)' : 'Conexão restabelecida (este aparelho)'); if (!off) { sendAck(); publishMachine(); } render(); });
const doLogout = () => { if (confirm('Sair deste perfil neste aparelho?')) SafeLink.logout().then(() => { $('lgPass').value = ''; }); };
$('logoutBtn').addEventListener('click', doLogout);
$('logoutTop').addEventListener('click', doLogout);
$('lgBtn').addEventListener('click', () => { $('lgMsg').textContent = 'Entrando…'; SafeLink.login($('lgEmail').value.trim(), $('lgPass').value).catch(e => { $('lgMsg').textContent = 'Falha no login: ' + e.message; }); });
$('export').addEventListener('click', () => exportCSV('safe-zone-puller-eventos.csv',
  ['Data/hora', 'Evento', 'Bloco turma', 'Sentido', 'Seq.', 'Distância nominal (m)', 'Distância conservadora (m)', 'GPS ± (m)', 'Estado', 'Máquina x (m)', 'Fonte posição', 'Config. versão', 'CF', 'Turma', 'Máquina/operador', 'Crítico (m)', 'Intervenção (m)', 'Preventivo (m)'],
  ['time', 'event', 'block', 'dir', 'seq', 'd', 'dc', 'acc', 'state', 'mx', 'src', 'cfgv', 'cf', 'turma', 'operador', 'critical', 'intervention', 'warning'], st.events));

// ----- ligação -----
SafeLink.onConn(() => render());
SafeLink.start({ session: SESSION_ID, role: 'puller', onAuth });
SafeLink.on('config', v => {
  const prev = st.cfg; st.cfg = v || null;
  if (v && (!prev || prev.version !== v.version)) { log('Configuração recebida v' + v.version + (v.field ? ' · ' + (v.field.kind === 'real' ? 'mapa real' : 'pivô simulado') : '')); if (st.src === 'real') applyFix(); else if (st.machine.x !== null) st.machine.x = Math.min(st.machine.x, F().D); }
  sendAck(); render();
});
SafeLink.on('crew', onCrew);
SafeLink.on('crewAck', v => { if (v && st.crew && v.seq === st.crew.seq) st.ackedSeq = v.seq; });
SafeLink.on('presence/apontador', v => { const was = presenceOnline(st.apPresence); st.apPresence = v || null; const is = presenceOnline(v); if (was !== is && v) log(is ? 'Apontador conectado' : 'Apontador desconectado'); render(); });
startHeartbeat(SafeLink, 'puller');
setSource(new URLSearchParams(location.search).get('sim') === '1' ? 'sim' : 'real');
setInterval(tick, 1000); registerSW();
window.__safeTest = { st, evaluate, render, publishMachine, setSource };
