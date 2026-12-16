// ===== Tela do apontador =====
import { SESSION_ID, DEFAULTS, DEFAULT_CENTER } from './config.js';
import { SafeLink } from './link.js';
import * as G from './geo.js';
import { parseMapFile } from './mapfile.js';
import { $, fmt, clockS, agoS, dirTxt, show, presenceOnline, startHeartbeat, registerSW, exportCSV, createMap, initTheme, createAlerter, RANK, flash } from './ui.js';
initTheme($('themeBtn'));

const FIELDS = ['area', 'az', 'b1', 'width', 'crewBlocks', 'machineBlocks', 'warning', 'intervention', 'critical', 'margin', 'updateMin', 'crewRate', 'maxAcc', 'gpsValidity', 'crewValidity', 'ackTimeout'];
const IDF = ['cf', 'cooperado', 'turma', 'operador'];
const st = { inside: null, rank: 0, remindSeq: null, cfg: null, cfgInit: false, formVersion: null, selBlock: 67, selDir: 'right', sent: null, ack: null, machine: null, presence: null, pending: null, seqLocal: 0, ackAlert: false, lastKey: null, events: [], authOk: false, center: { ...DEFAULT_CENTER }, kind: 'simulado', ring: null };
const C = () => st.cfg || DEFAULTS;
const defaultField = () => G.circleField(DEFAULT_CENTER, DEFAULTS.area, G.effAz(DEFAULTS));
const F = () => (st.cfg && st.cfg.field) || defaultField();
const N = () => G.blockCount(F(), C().width);
const now = () => SafeLink.now();
const map = createMap($('map'), { label: 'PULLER' });
const AL = createAlerter();
const COMPASS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
const compass = b => COMPASS[Math.round(((b % 360) + 360) % 360 / 45) % 8];
function sideLabels() { const az = Number($('az').value) || 0; $('b1').options[0].text = 'Lado ' + compass(G.sideBearing(az, 0)); $('b1').options[1].text = 'Lado ' + compass(G.sideBearing(az, 1)); }

const TEXT = {
  outside: 'FORA DO LIMITE PREVENTIVO', warning: 'ATENÇÃO · APROXIMAÇÃO', intervention: 'INTERVENÇÃO · PULLER DEVE PARAR O AVANÇO', zone: 'CRÍTICO · ZONA DE EXCLUSÃO', onCrew: 'CRÍTICO · PULLER NA FAIXA DA TURMA', rear: 'CRÍTICO · PULLER NA RETAGUARDA',
  noAuth: 'NÃO CONECTADO · FAZER LOGIN', apOff: 'SEM CONEXÃO · APARELHO DO APONTADOR', noCfg: 'AGUARDANDO CONFIGURAÇÃO DO CAMPO', noMachine: 'SEM POSIÇÃO DA PULLER', gpsStale: 'POSIÇÃO DA PULLER VENCIDA', gpsPoor: 'PRECISÃO DO GPS DA PULLER INSUFICIENTE',
  noCrew: 'NENHUM BLOCO ENVIADO · INFORMAR A FRENTE', cfgChanged: 'CONFIGURAÇÃO ALTERADA · REENVIAR BLOCO', crewStale: 'POSIÇÃO DA TURMA VENCIDA · RECONFIRMAR BLOCO', noAck: 'PULLER NÃO CONFIRMOU A POSIÇÃO DA TURMA'
};

function sameAsSent() { const s = st.sent; return !!s && s.block === st.selBlock && s.dir === st.selDir && s.cfgVersion === C().version; }
function acked() { return !!st.sent && !!st.ack && st.ack.seq === st.sent.seq; }
function machineFresh() { const m = st.machine; return SafeLink.connected && !!m && (now() - m.t) / 1000 <= C().gpsValidity; }
function crewNow() {
  const s = st.sent, c = C(); if (!s || !st.cfg || s.cfgVersion !== c.version) return null;
  const f = F(); return G.project(G.crew(s.block, s.dir, c.width, c.crewBlocks, f.D), (now() - s.t) / 60000, c.crewRate, f.D);
}

function evaluate() {
  const c = C(), s = st.sent, out = { valid: false, key: '', text: '', level: 'unknown', geo: null, crew: crewNow() };
  let k = null;
  if (!st.authOk) k = 'noAuth';
  else if (!SafeLink.connected) k = 'apOff';
  else if (!st.cfg) k = 'noCfg';
  else if (!st.machine) k = 'noMachine';
  else if (!machineFresh()) k = 'gpsStale';
  else if (st.machine.acc > c.maxAcc) k = 'gpsPoor';
  else if (!s) k = 'noCrew';
  else if (!out.crew) k = 'cfgChanged';
  else if ((now() - s.t) / 60000 > c.crewValidity) k = 'crewStale';
  else if (!acked() && (now() - s.t) / 1000 > c.ackTimeout) k = 'noAck';
  if (k) { out.key = k; out.text = TEXT[k]; return out; }
  const g = G.classify(st.machine.x, out.crew, { gpsAcc: st.machine.acc, margin: c.margin, reach: G.reachOf(c), critical: c.critical, intervention: c.intervention, warning: c.warning });
  out.valid = true; out.geo = g; out.level = g.level; out.key = g.reason; out.text = TEXT[g.reason]; return out;
}

function log(event, ev) {
  ev = ev || evaluate(); const s = st.sent, c = C(), m = st.machine;
  st.events.unshift({ time: new Date().toLocaleString('pt-BR'), seq: s ? s.seq : '', event, block: s ? s.block : '', dir: s ? (s.dir === 'right' ? 'Direita' : 'Esquerda') : '', d: ev.valid ? ev.geo.d : null, dc: ev.valid ? ev.geo.dc : null, state: ev.text, mx: m ? m.x : '', acc: m ? m.acc : '', cfgv: st.cfg ? st.cfg.version : '', cf: c.cf, cooperado: c.cooperado, turma: c.turma, operador: c.operador, width: c.width, crewBlocks: c.crewBlocks, critical: c.critical, intervention: c.intervention, warning: c.warning, crewRate: c.crewRate });
  if (st.events.length > 2000) st.events.pop();
  const body = $('historyBody'); body.textContent = '';
  for (const e of st.events.slice(0, 300)) { const tr = document.createElement('tr'); for (const v of [e.time, e.seq, e.event, e.block === '' ? '—' : e.block + ' · ' + e.dir, e.d === null ? '—' : fmt(e.d, 1), e.state]) { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); } body.appendChild(tr); }
  $('eventCount').textContent = '(' + st.events.length + ' eventos)';
}

// Envio em duas etapas. Sem conexão: NÃO envia e exige reconfirmação com o turmeiro.
function sendBlock() {
  const n = N(), b = st.selBlock;
  if (!st.cfg) { $('inputError').textContent = 'Aguardando configuração do campo.'; return; }
  if (!Number.isInteger(b) || b < 1 || b > n) { $('inputError').textContent = 'Bloco deve ser inteiro entre 1 e ' + n + '.'; return; }
  if (!SafeLink.connected) { st.pending = { block: b, dir: st.selDir }; log('SEM CONEXÃO: bloco ' + b + ' NÃO enviado'); render(); return; }
  const re = sameAsSent(), seq = Math.max(st.seqLocal, st.sent ? st.sent.seq : 0) + 1; st.seqLocal = seq; st.pending = null;
  const prev = st.sent && st.sent.cfgVersion === st.cfg.version ? st.sent : null;
  const adv = prev ? ' · ' + (b - prev.block >= 0 ? '+' : '') + (b - prev.block) + ' blocos em ' + fmt((now() - prev.t) / 60000, 1) + ' min' : '';
  log((re ? 'Bloco reconfirmado: ' : 'Bloco informado: ') + b + ' · ' + (st.selDir === 'right' ? 'Direita' : 'Esquerda') + ' · seq. ' + seq + adv);
  SafeLink.write('crew', { seq, block: b, dir: st.selDir, t: now(), cfgVersion: st.cfg.version })
    .then(() => { log('Gravado no servidor · seq. ' + seq); render(); })
    .catch(e => { log('ENVIO REJEITADO · seq. ' + seq + ': ' + e.message); render(); });
  render();
}

function receipt() {
  const s = st.sent, c = C();
  if (st.pending) return ['NÃO ENVIADO · sem conexão', 'bad'];
  if (!s) return ['—', 'bad'];
  if (s.cfgVersion !== c.version) return ['Configuração alterada · reenviar', 'bad'];
  if (acked()) return ['✓ Recebido ' + clockS(st.ack.rx) + (st.ack.rx && s.t ? ' · ida e volta ' + fmt(Math.max(0, st.ack.rx - s.t) / 1000, 1) + ' s' : ''), 'ok'];
  return (now() - s.t) / 1000 > c.ackTimeout ? ['Sem confirmação · ' + agoS(s.t), 'bad'] : ['Aguardando confirmação…', 'wait'];
}

function syncForm(force) {
  if (!force && (!st.cfg || st.formVersion === st.cfg.version)) return;
  const c = C(); st.formVersion = st.cfg ? st.cfg.version : null;
  for (const f of FIELDS.concat(IDF)) $(f).value = c[f] ?? DEFAULTS[f] ?? '';
  sideLabels();
  if (c.field && c.field.kind === 'simulado') st.center = { ...c.field.origin };
}

function render() {
  const ev = evaluate(), c = C(), n = N(), m = st.machine, s = st.sent, fresh = machineFresh(), f = F();
  if (ev.key !== st.lastKey) {
    const r = RANK[ev.level];
    if (st.lastKey !== null && r > st.rank && ev.valid) { flash($('flash'), ev.level, ev.text); AL.pattern(ev.level); AL.say('Puller a ' + fmt(Math.max(0, ev.geo.d), 0) + ' metros da turma. Avise o turmeiro.'); }
    st.rank = r; st.lastKey = ev.key; st.ackAlert = false; log(ev.text, ev); $('ackMessage').textContent = ev.level === 'outside' ? 'Nenhum alerta ativo.' : 'Alerta ainda não confirmado.'; }
  // Puller entrando no pivô: avisar a turma (quase-acidente mais citado).
  let apMsg = '';
  if (fresh) { const vr = G.vRange(f, m.x), inside = m.x >= 0 && m.x <= f.D && !!vr && m.y >= vr[0] && m.y <= vr[1];
    if (st.inside === false && inside) { st.enteredAt = Date.now(); log('Puller ENTROU no pivô'); flash($('flash'), 'warning', 'PULLER ENTROU NO PIVÔ · AVISE A TURMA'); AL.pattern('warning'); AL.say('A Puller entrou no pivô. Avise a turma pelo rádio.'); }
    else if (st.inside === true && !inside) log('Puller saiu do pivô');
    st.inside = inside; }
  if (st.enteredAt && Date.now() - st.enteredAt < 120000) apMsg = '⚠ PULLER ENTROU NO PIVÔ às ' + new Date(st.enteredAt).toLocaleTimeString('pt-BR') + ' · avise a turma pelo rádio';
  // Lembrete por tempo para reconfirmar a frente com o turmeiro.
  if (!apMsg && s && st.cfg && s.cfgVersion === c.version && c.updateMin && (now() - s.t) / 60000 >= c.updateMin) {
    apMsg = '⏱ Pedir ao turmeiro o bloco atual · último envio ' + agoS(s.t);
    if (st.remindSeq !== s.seq) { st.remindSeq = s.seq; log('Lembrete: reconfirmar o bloco com o turmeiro'); AL.pattern('info'); AL.say('Confirme o bloco da turma com o turmeiro.'); }
  }
  $('apAlert').style.display = apMsg ? 'block' : 'none'; $('apAlert').textContent = apMsg;
  $('zoneBanner').className = 'status ' + (ev.level === 'outside' ? '' : ev.level); $('zoneBanner').textContent = ev.text;
  document.querySelectorAll('.level').forEach(el => el.classList.toggle('active', el.dataset.l === ev.level));
  if (ev.valid) {
    const g = ev.geo; $('distanceText').textContent = fmt(g.d, 0) + ' m';
    $('consText').textContent = g.d <= 0 ? 'Puller na faixa da turma ou atrás dela.' : 'Conservadora (GPS ± ' + fmt(m.acc, 1) + ' m, margem ' + fmt(c.margin, 1) + ' m, meia largura da Puller ' + fmt(G.reachOf(c), 1) + ' m): ' + fmt(g.dc, 0) + ' m';
  } else { $('distanceText').textContent = '—'; $('consText').textContent = 'Sem cálculo válido.'; }
  const on = SafeLink.connected && st.authOk;
  $('apComm').textContent = on ? '● Conectado' : '● Sem conexão'; $('apComm').className = on ? 'ok' : 'bad';
  const pr = st.presence, pOn = presenceOnline(pr);
  $('pullerComm').textContent = !pr ? '—' : pOn ? '● Online' : '● Desconectada desde ' + clockS(pr.at); $('pullerComm').className = pOn ? 'ok' : 'bad';
  $('lastUpdate').textContent = m ? clockS(m.t) + ' · ' + agoS(m.t) + (m.src === 'sim' ? ' · simulada' : '') : '—'; $('lastUpdate').className = fresh ? '' : 'bad';
  $('accuracy').textContent = fresh ? '± ' + fmt(m.acc, 1) + ' m' + (m.acc > c.maxAcc ? ' · insuficiente' : '') : 'Indisponível'; $('accuracy').className = fresh && m.acc <= c.maxAcc ? 'ok' : 'bad';
  $('crewUpdate').textContent = s ? clockS(s.t) + ' · ' + agoS(s.t) : '—'; $('crewUpdate').className = ev.key === 'crewStale' ? 'bad' : '';
  const [rt, rc] = receipt(); $('receipt').textContent = rt; $('receipt').className = rc;
  $('projInfo').textContent = ev.crew ? '+' + fmt(ev.crew.adv, 1) + ' m além da confirmada (' + fmt(c.crewRate) + ' m/h)' : '—';
  if ($('identity')) $('identity').textContent = [c.cf ? 'CF ' + c.cf : '', c.turma].filter(Boolean).join(' / ') || 'Não identificado';
  $('pivotInfo').textContent = (f.kind === 'real' ? 'Mapa real · ' : 'Pivô simulado · ') + fmt(f.areaHa, 1) + ' ha · ' + n + ' blocos · turma ' + fmt(c.crewBlocks * c.width, 1) + ' m';
  $('progress').max = n; $('progress').value = st.selBlock; $('progress').setAttribute('aria-valuetext', 'Bloco ' + st.selBlock + ' de ' + n);
  $('selOut').textContent = 'Bloco ' + st.selBlock + ' / ' + n; $('endScale').textContent = n + ' · Direita';
  if (document.activeElement !== $('blockInput')) $('blockInput').value = st.selBlock; $('blockInput').max = n;
  $('minus').disabled = st.selBlock <= 1; $('plus').disabled = st.selBlock >= n;
  for (const [id, d] of [['leftBtn', 'left'], ['rightBtn', 'right']]) { $(id).classList.toggle('active', st.selDir === d); $(id).setAttribute('aria-pressed', String(st.selDir === d)); }
  const same = sameAsSent();
  $('sendBtn').disabled = !st.authOk || !st.cfg;
  $('sendBtn').textContent = same ? 'RECONFIRMAR BLOCO ' + st.selBlock : 'ENVIAR BLOCO ' + st.selBlock + ' · ' + dirTxt(st.selDir);
  $('sendBtn').classList.toggle('pending', !same);
  const pn = $('pendingNote'); pn.classList.toggle('bad', !!st.pending);
  pn.textContent = st.pending ? 'NÃO ENVIADO (sem conexão): bloco ' + st.pending.block + '. Ao reconectar, reconfirme com o turmeiro e envie de novo.'
    : !s ? 'Nenhum bloco enviado à Puller.'
    : s.cfgVersion !== c.version ? 'Configuração alterada: reenvie o bloco atual da turma.'
    : same ? '' : 'Selecionado ainda NÃO enviado. A Puller mostra o bloco ' + s.block + ' · ' + dirTxt(s.dir) + (s.dir !== st.selDir ? ' · SENTIDO ALTERADO' : '') + '.';
  const box = $('sentBox'); box.textContent = '';
  if (!s) box.textContent = 'Nenhum bloco enviado.';
  else { const a = document.createElement('strong'); a.textContent = 'Enviado: bloco ' + s.block + ' · ' + dirTxt(s.dir) + ' · seq. ' + s.seq + ' · config. v' + s.cfgVersion; const b = document.createElement('div'); b.textContent = 'Informado às ' + clockS(s.t) + ' (' + agoS(s.t) + ')'; const d = document.createElement('div'); d.textContent = rt; d.className = rc; box.append(a, b, d); }
  $('ackButton').disabled = ev.level === 'outside' || st.ackAlert;
  $('connBtn').textContent = SafeLink.connected || !st.authOk ? 'Simular perda de conexão' : 'Restabelecer conexão';
  $('logoutBtn').style.display = SafeLink.mode === 'supabase' ? '' : 'none';
  const badge = $('linkBadge'); badge.textContent = (SafeLink.mode === 'supabase' ? 'SUPABASE' : 'LOCAL') + ' · ' + SESSION_ID + (on ? ' · ONLINE' : ' · OFFLINE'); badge.classList.toggle('off', !on);
  $('legendRadius').textContent = 'Exclusão ' + fmt(c.critical) + ' m';
  $('simBtn').classList.toggle('active', st.kind === 'simulado'); $('realBtn').classList.toggle('active', st.kind === 'real');
  show($('simBox'), st.kind === 'simulado'); show($('realBox'), st.kind === 'real');
  $('centerInfo').textContent = 'Centro: ' + st.center.lat.toFixed(5) + ', ' + st.center.lon.toFixed(5);
  const g = G.crew(st.selBlock, st.selDir, c.width, c.crewBlocks, f.D);
  const ovKeys = ['noAuth', 'apOff', 'noCfg', 'noMachine', 'gpsStale', 'gpsPoor', 'noCrew', 'cfgChanged'];
  map.draw({ field: f, crew: ev.crew, critical: c.critical, dim: false, ghostX: same ? null : g.front, machine: fresh ? m : null, overlay: ovKeys.includes(ev.key) ? ev.text : '', dir: ev.crew ? (ev.crew.sign === 1 ? 'AVANÇO DA TURMA →' : '← AVANÇO DA TURMA') : 'SEM BLOCO VÁLIDO ENVIADO' });
}

function onAuth(state, msg) {
  st.authOk = state === 'ok';
  $('userBar').hidden = !(SafeLink.mode === 'supabase' && st.authOk);
  if (state === 'ok') $('userEmail').textContent = msg;
  $('loginCard').classList.toggle('show', SafeLink.mode === 'supabase' && !st.authOk);
  $('lgMsg').textContent = state === 'error' ? msg : '';
  log(state === 'ok' ? 'Sessão iniciada · ' + msg : state === 'login' ? 'Aguardando login' : 'Erro · ' + msg); render();
}

// ----- controles -----
function select(b) { const n = N(); st.selBlock = Math.max(1, Math.min(n, Math.round(b))); $('inputError').textContent = ''; render(); }
for (const e of ['input', 'change']) $('progress').addEventListener(e, () => select(Number($('progress').value)));
$('minus').addEventListener('click', () => select(st.selBlock - 1));
$('plus').addEventListener('click', () => select(st.selBlock + 1));
function typed() { const v = $('blockInput').value.trim(), b = Number(v), n = N(); if (v === '' || !Number.isInteger(b) || b < 1 || b > n) { $('inputError').textContent = 'Bloco deve ser inteiro entre 1 e ' + n + '.'; return false; } select(b); return true; }
$('blockInput').addEventListener('change', typed);
$('blockInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); typed(); } });
for (const [id, d] of [['leftBtn', 'left'], ['rightBtn', 'right']]) $(id).addEventListener('click', () => { st.selDir = d; render(); });
$('sendBtn').addEventListener('click', () => { if (document.activeElement === $('blockInput') && !typed()) return; sendBlock(); });
$('ackButton').addEventListener('click', () => { const ev = evaluate(); if (ev.level !== 'outside' && !st.ackAlert) { st.ackAlert = true; log('Ciência do alerta: ' + ev.text, ev); $('ackMessage').textContent = 'Ciência registrada às ' + new Date().toLocaleTimeString('pt-BR') + '. O alerta permanece.'; render(); } });
$('connBtn').addEventListener('click', () => { const off = SafeLink.connected; SafeLink.setOffline(off); log(off ? 'Perda de conexão simulada (este aparelho)' : 'Conexão restabelecida (este aparelho)'); render(); });
const doLogout = () => { if (confirm('Sair deste perfil neste aparelho?')) SafeLink.logout().then(() => { $('lgPass').value = ''; }); };
$('logoutBtn').addEventListener('click', doLogout);
$('logoutTop').addEventListener('click', doLogout);
$('lgBtn').addEventListener('click', () => { $('lgMsg').textContent = 'Entrando…'; SafeLink.login($('lgEmail').value.trim(), $('lgPass').value).catch(e => { $('lgMsg').textContent = 'Falha no login: ' + e.message; }); });

// ----- mapa do pivô -----
$('simBtn').addEventListener('click', () => { st.kind = 'simulado'; render(); });
$('realBtn').addEventListener('click', () => { st.kind = 'real'; render(); });
$('hereBtn').addEventListener('click', () => {
  if (!navigator.geolocation) { $('formError').textContent = 'Este navegador não fornece localização.'; return; }
  $('centerInfo').textContent = 'Obtendo localização…';
  navigator.geolocation.getCurrentPosition(p => {
    st.center = { lat: p.coords.latitude, lon: p.coords.longitude };
    $('formError').textContent = 'Centro definido (± ' + fmt(p.coords.accuracy) + ' m). Toque em "Publicar configuração" para enviar à Puller.'; render();
  }, e => { $('formError').textContent = 'Localização negada ou indisponível: ' + e.message; render(); }, { enableHighAccuracy: true, timeout: 20000 });
});
$('fileInput').addEventListener('change', async () => {
  const file = $('fileInput').files[0]; if (!file) return;
  $('fileInfo').textContent = 'Lendo ' + file.name + '…';
  try {
    st.ring = await parseMapFile(file);
    const f = G.polygonField(st.ring, G.effAz({ az: Number($('az').value) || 0, b1: Number($('b1').value) }));
    $('fileInfo').textContent = file.name + ' · ' + fmt(f.areaHa, 1) + ' ha · ' + st.ring.length + ' pontos. Confira a direção das linhas e publique.';
  } catch (e) { st.ring = null; $('fileInfo').textContent = 'Não foi possível ler o arquivo: ' + e.message; }
});

$('apply').addEventListener('click', () => {
  const p = {}; for (const f of FIELDS) p[f] = Number($(f).value);
  const ok = Object.values(p).every(Number.isFinite) && p.area >= 1 && p.area <= 1000 && p.az >= 0 && p.az < 180 && p.width >= .1 && p.width <= 100 && Number.isInteger(p.crewBlocks) && p.crewBlocks >= 1 && p.crewBlocks <= 200 && p.critical >= 1 && p.intervention > p.critical && p.warning > p.intervention && p.warning <= 5000 && p.margin >= 0 && (p.b1 === 0 || p.b1 === 1) && Number.isInteger(p.machineBlocks) && p.machineBlocks >= 1 && p.machineBlocks <= 20 && p.updateMin >= 1 && p.updateMin < p.crewValidity && p.crewRate >= 0 && p.maxAcc >= 1 && p.gpsValidity >= 1 && p.crewValidity >= .1 && p.ackTimeout >= 1;
  if (!ok) { $('formError').textContent = 'Revise os parâmetros. Deve valer: preventivo > intervenção > crítico; direção entre 0 e 180°; blocos inteiros; lembrete menor que a validade da turma.'; return; }
  let field;
  if (st.kind === 'real') { if (!st.ring) { $('formError').textContent = 'Escolha o arquivo do mapa real antes de publicar.'; return; } field = G.polygonField(st.ring, G.effAz(p)); }
  else field = G.circleField(st.center, p.area, G.effAz(p));
  if (p.width >= field.D) { $('formError').textContent = 'Largura do bloco maior que o pivô.'; return; }
  if (!SafeLink.connected) { $('formError').textContent = 'Sem conexão: configuração NÃO publicada.'; return; }
  $('formError').textContent = '';
  const next = { ...p, field, version: (st.cfg ? st.cfg.version : 0) + 1 }; for (const f of IDF) next[f] = $(f).value.trim();
  SafeLink.write('config', next).then(() => { log('Configuração v' + next.version + ' publicada (' + (field.kind === 'real' ? 'mapa real' : 'pivô simulado') + ') · reenviar bloco'); render(); }).catch(e => { $('formError').textContent = 'Configuração rejeitada: ' + e.message; });
});
$('az').addEventListener('input', sideLabels);
document.querySelectorAll('.presets button').forEach(b => b.addEventListener('click', () => { const v = Number(b.dataset.p); $('critical').value = v; $('intervention').value = v + 50; $('warning').value = v + 100; $('formError').textContent = 'Escala ' + v + ' / ' + (v + 50) + ' / ' + (v + 100) + ' m. Toque em "Publicar configuração".'; }));
$('soundBtn').addEventListener('click', async () => {
  if (AL.on) { await AL.disable(); $('soundBtn').textContent = 'Ativar som, voz e tela ligada'; $('soundState').textContent = 'Som e voz desativados.'; return; }
  try { const wl = await AL.enable(); $('soundBtn').textContent = 'Desativar som e voz'; $('soundState').textContent = 'Som e voz ativos · ' + wl + '.'; log('Som e voz ativados · ' + wl); } catch (e) { $('soundState').textContent = 'Não foi possível ativar o som: ' + e.message; }
});
$('flash').addEventListener('click', () => $('flash').classList.remove('show'));
$('export').addEventListener('click', () => exportCSV('safe-zone-apontador-eventos.csv',
  ['Data/hora', 'Seq.', 'Evento', 'Bloco enviado', 'Sentido', 'Distância nominal (m)', 'Distância conservadora (m)', 'Estado', 'Puller x (m)', 'GPS ± (m)', 'Config. versão', 'CF', 'Cooperado', 'Turma', 'Máquina/operador', 'Bloco (m)', 'Blocos ocupados', 'Crítico (m)', 'Intervenção (m)', 'Preventivo (m)', 'Projeção turma (m/h)'],
  ['time', 'seq', 'event', 'block', 'dir', 'd', 'dc', 'state', 'mx', 'acc', 'cfgv', 'cf', 'cooperado', 'turma', 'operador', 'width', 'crewBlocks', 'critical', 'intervention', 'warning', 'crewRate'], st.events));

// ----- ligação -----
SafeLink.onConn(() => render());
SafeLink.start({ session: SESSION_ID, role: 'apontador', onAuth });
SafeLink.on('config', v => {
  if (v) { const prev = st.cfg; st.cfg = v; if (v.field) st.kind = v.field.kind; st.selBlock = Math.min(st.selBlock, N()); syncForm(); if (!prev || prev.version !== v.version) log('Configuração ativa v' + v.version); render(); return; }
  st.cfg = null;
  if (!st.cfgInit && SafeLink.connected) { st.cfgInit = true; SafeLink.write('config', { ...DEFAULTS, field: defaultField() }).catch(e => log('Falha ao publicar configuração inicial: ' + e.message)); }
  render();
});
SafeLink.on('crew', v => { st.sent = v || null; if (v) st.seqLocal = Math.max(st.seqLocal, v.seq); render(); });
SafeLink.on('crewAck', v => { const was = acked(); st.ack = v || null; if (!was && acked()) log('Recebido pela Puller · bloco ' + st.sent.block + ' · seq. ' + st.sent.seq); render(); });
SafeLink.on('machine', v => { st.machine = v || null; });
SafeLink.on('presence/puller', v => { const was = presenceOnline(st.presence); st.presence = v || null; const is = presenceOnline(v); if (was !== is && v) log(is ? 'Puller conectada' : 'Puller desconectada'); render(); });
startHeartbeat(SafeLink, 'apontador');
syncForm(true); render(); setInterval(render, 1000); registerSW();
window.__safeTest = { st, evaluate, render, sendBlock };
