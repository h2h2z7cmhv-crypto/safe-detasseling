// ===== Peças de tela compartilhadas pelas duas telas =====
import { bounds } from './geo.js';

export const $ = id => document.getElementById(id);
export const fmt = (n, d = 0) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const clockS = ms => ms ? new Date(ms).toLocaleTimeString('pt-BR') : '—';
export function agoS(ms) {
  if (!ms) return '';
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  return s < 60 ? 'há ' + s + ' s' : 'há ' + Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s';
}
export const dirTxt = d => d === 'right' ? 'DIREITA →' : '← ESQUERDA';
export function attrs(el, o) { for (const [k, v] of Object.entries(o)) el.setAttribute(k, String(v)); }
export function show(el, on) { el.style.display = on ? '' : 'none'; }

// Presença por "batimento": online se o último sinal tem menos de 20 s.
export const presenceOnline = p => !!p && !!p.online && (Date.now() - p.at) < 20000;
export function startHeartbeat(link, role) {
  const beat = () => { if (link.connected) link.write('presence/' + role, { online: true, at: link.TS }).catch(() => {}); };
  beat(); setInterval(beat, 5000);
  link.onConn(c => { if (c) beat(); });
}

export function registerSW() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

function cell(v) { let s = String(v ?? ''); if (typeof v === 'string' && /^\s*[=+@-]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }
export function exportCSV(filename, head, keys, events) {
  const num = x => typeof x === 'number' ? String(Math.round(x * 100) / 100).replace('.', ',') : x;
  const csv = [head.map(cell).join(';'), ...events.slice().reverse().map(e => keys.map(k => cell(num(e[k]))).join(';'))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const LEVEL_TEXT = { outside: 'FORA DO PREVENTIVO', warning: 'ATENÇÃO', intervention: 'INTERVENÇÃO', critical: 'CRÍTICO', unknown: 'INVÁLIDO' };

// ===== Mapa do pivô (SVG) =====
// O mapa é desenhado no sistema do campo: linhas de plantio na vertical,
// blocos da esquerda para a direita. A seta "N" mostra onde fica o norte.
export function createMap(el, { label = 'PULLER' } = {}) {
  const lw = label.length * 6.6 + 20;
  el.innerHTML = `<svg viewBox="78 72 364 386" role="img" aria-label="Mapa do pivô com a turma, a zona de exclusão e a Puller">
<defs><clipPath id="fc"><path class="fpath"/></clipPath>
<pattern id="rows" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M4.5 0V9" class="m-rows" stroke-width=".9"/></pattern>
<pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V10" class="m-hatch" stroke-width="2.5"/></pattern></defs>
<path class="fpath m-field"/>
<g clip-path="url(#fc)"><rect x="60" y="60" width="400" height="400" fill="url(#rows)"/>
<g data-k="crew">
<rect data-k="worked" class="m-worked" y="60" height="400"/>
<rect data-k="band" class="m-zone" y="60" height="400"/>
<rect data-k="hatch" y="60" height="400" fill="url(#hatch)"/>
<rect data-k="proj" class="m-proj" y="60" height="400"/>
<rect data-k="crewBand" class="m-crew" y="60" height="400"/>
<line data-k="rear" class="m-rear" y1="60" y2="460" stroke-width="2"/>
<line data-k="front" class="m-front" y1="60" y2="460" stroke-width="3" stroke-dasharray="9 6" stroke-linecap="round"/>
<line data-k="projLine" class="m-projline" y1="60" y2="460" stroke-width="2.4"/>
<g data-k="bandText" text-anchor="middle" class="m-zonetext"><path data-k="arrow" d="M-19 -5H3V-13L21 0L3 13V5H-19Z"/><text data-k="radius" y="34" font-size="18" font-weight="800">200 m</text><text y="48" font-size="9.5" font-weight="700" letter-spacing=".08em">EXCLUSÃO</text></g>
<text data-k="crewText" text-anchor="middle" class="m-ink" font-size="10" font-weight="800" letter-spacing=".12em">TURMA</text>
</g>
<line data-k="ghost" class="m-ghost" y1="60" y2="460" stroke-width="1.6" stroke-dasharray="3 4"/>
</g>
<path class="fpath m-edge"/>
<g transform="translate(424 92)"><circle r="13" class="m-chip"/><g data-k="north"><path d="M0 -9L4.5 3.5L0 .5L-4.5 3.5Z" class="m-ink"/></g><text y="27" text-anchor="middle" font-size="9" class="m-mut" font-weight="800">N</text></g>
<g data-k="machine"><circle data-k="halo" class="m-halo" r="9"/><circle data-k="dot" class="m-dot" r="7.5"/>
<g data-k="mlabel"><rect x="${-lw / 2}" y="-11" width="${lw}" height="22" rx="11" class="m-chip"/><text y="4" font-size="10.5" class="m-ink" font-weight="800" text-anchor="middle">${label}</text></g></g>
<text data-k="dir" x="260" y="452" text-anchor="middle" class="m-mut" font-size="12" font-weight="800" letter-spacing=".04em">—</text>
<g data-k="overlay"><rect x="96" y="236" width="328" height="46" rx="12" class="m-ov"/><text data-k="ovText" x="260" y="264" text-anchor="middle" class="m-ink" font-size="12.5" font-weight="800">—</text></g>
</svg>`;
  const q = key => el.querySelector(`[data-k="${key}"]`);

  // s: { field, crew (com confirmedFront), critical, valid, dim, ghostX, machine{x,y,acc}|null, overlay, dir }
  function draw(s) {
    const f = s.field, b = bounds(f.poly), Du = b.maxU - b.minU, Dv = b.maxV - b.minV;
    const sc = 350 / Math.max(Du, Dv, 1), cv = (b.minV + b.maxV) / 2;
    const px = x => 260 + (x - Du / 2) * sc, py = v => 255 - (v - cv) * sc;
    const d = 'M' + f.poly.map(([u, v]) => px(u - f.minU).toFixed(1) + ' ' + py(v).toFixed(1)).join('L') + 'Z';
    el.querySelectorAll('.fpath').forEach(p => p.setAttribute('d', d));
    attrs(q('north'), { transform: `rotate(${-f.az})` });

    let zoneX = null; const boxes = [];
    const c = s.crew; show(q('crew'), !!c);
    if (c) {
      q('crew').style.opacity = s.dim ? '.35' : '1';
      const D = f.D, cf = px(c.confirmedFront ?? c.front), pf = px(c.front), r = px(c.rear);
      const edge = px(Math.max(0, Math.min(D, c.front + c.sign * s.critical)));
      attrs(q('crewBand'), { x: Math.min(cf, r), width: Math.max(.5, Math.abs(cf - r)) });
      attrs(q('proj'), { x: Math.min(cf, pf), width: Math.abs(pf - cf) });
      for (const k of ['band', 'hatch']) attrs(q(k), { x: Math.min(pf, edge), width: Math.abs(edge - pf) });
      attrs(q('worked'), c.sign === 1 ? { x: 60, width: Math.max(0, r - 60) } : { x: r, width: Math.max(0, 460 - r) });
      attrs(q('front'), { x1: cf, x2: cf }); attrs(q('rear'), { x1: r, x2: r });
      attrs(q('projLine'), { x1: pf, x2: pf }); show(q('projLine'), Math.abs(pf - cf) > .5);
      zoneX = (pf + edge) / 2; attrs(q('arrow'), { transform: `scale(${c.sign} 1)` });
      q('radius').textContent = fmt(s.critical) + ' m';
      attrs(q('crewText'), { transform: `translate(${(cf + r) / 2 + 3.5} ${340}) rotate(-90)` });
    }
    const g = s.ghostX; show(q('ghost'), g != null); if (g != null) attrs(q('ghost'), { x1: px(g), x2: px(g) });
    const m = s.machine; show(q('machine'), !!m);
    if (m) {
      const mx = px(m.x), my = py(m.y);
      attrs(q('dot'), { cx: mx, cy: my }); attrs(q('halo'), { cx: mx, cy: my, r: Math.max(9, m.acc * sc) });
      // Etiqueta abaixo do ponto; acima se não couber embaixo.
      const lx = Math.max(120, Math.min(400, mx)), ly = my + 24 > 432 ? my - 24 : my + 24;
      attrs(q('mlabel'), { transform: `translate(${lx} ${ly})` });
      boxes.push([mx - 11, my - 11, mx + 11, my + 11], [lx - lw / 2 - 3, ly - 13, lx + lw / 2 + 3, ly + 13]);
    }
    // Texto "200 m · EXCLUSÃO": na altura padrão, ou na primeira altura livre que não encosta na Puller.
    if (zoneX != null) {
      const hit = y => boxes.some(b => zoneX + 34 > b[0] && zoneX - 34 < b[2] && y + 54 > b[1] && y - 16 < b[3]);
      const zy = [236, 160, 316, 120, 360].find(y => !hit(y)) ?? 236;
      attrs(q('bandText'), { transform: `translate(${zoneX} ${zy})` });
    }
    q('dir').textContent = s.dir || '';
    show(q('overlay'), !!s.overlay); if (s.overlay) { const t = q('ovText'); t.textContent = s.overlay; t.removeAttribute('textLength'); t.removeAttribute('lengthAdjust'); t.setAttribute('font-size', s.overlay.length > 30 ? '11' : '12.5'); if (s.overlay.length > 38) { t.setAttribute('textLength', '304'); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } }
  }
  return { draw };
}

// ===== Tema claro/escuro: automático (sistema) → claro → escuro =====
export function initTheme(btn) {
  const order = ['auto', 'light', 'dark'], icon = { auto: '◐', light: '☀', dark: '☾' };
  let t = localStorage.getItem('theme') || 'auto';
  const apply = () => {
    if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    if (btn) { btn.textContent = icon[t]; btn.setAttribute('aria-label', 'Tema: ' + ({ auto: 'automático', light: 'claro', dark: 'escuro' })[t]); }
  };
  apply();
  if (btn) btn.addEventListener('click', () => { t = order[(order.indexOf(t) + 1) % 3]; localStorage.setItem('theme', t); apply(); });
}

// ===== Alertas para quem não está olhando a tela: som por nível, voz e tela ligada =====
// iPhone exige um toque do usuário para liberar som e voz. A tela precisa ficar acesa.
export function createAlerter() {
  const a = { on: false, ctx: null, wake: null };
  a.tone = (freq, dur, delay = 0) => {
    try { if (!a.on || !a.ctx) return; const t = a.ctx.currentTime + delay, o = a.ctx.createOscillator(), g = a.ctx.createGain();
      o.frequency.value = freq; g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(a.ctx.destination); o.start(t); o.stop(t + dur); } catch (e) {}
  };
  // Padrões diferentes para reconhecer o nível só pelo som.
  a.pattern = level => {
    if (level === 'critical') { a.tone(1150, .22); a.tone(820, .22, .25); a.tone(1150, .22, .5); a.tone(820, .22, .75); }
    else if (level === 'intervention') { a.tone(980, .14); a.tone(980, .14, .2); a.tone(980, .14, .4); }
    else if (level === 'warning') { a.tone(860, .18); a.tone(860, .18, .28); }
    else if (level === 'info') { a.tone(700, .12); a.tone(940, .16, .16); }
  };
  a.say = text => {
    if (!a.on || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; u.rate = 1.05; u.volume = 1; speechSynthesis.speak(u); } catch (e) {}
  };
  a.requestWake = async () => { try { if (navigator.wakeLock) { a.wake = await navigator.wakeLock.request('screen'); return 'tela ligada'; } return 'tela ligada não suportada'; } catch (e) { return 'tela ligada recusada'; } };
  a.enable = async () => {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error('som não suportado');
    a.ctx = a.ctx || new AC(); await a.ctx.resume(); a.on = true; a.pattern('info');
    if (window.speechSynthesis) { try { const u = new SpeechSynthesisUtterance('Alertas por voz ativados'); u.lang = 'pt-BR'; speechSynthesis.speak(u); } catch (e) {} }
    return a.requestWake();
  };
  a.disable = async () => { a.on = false; try { window.speechSynthesis && speechSynthesis.cancel(); if (a.wake) { await a.wake.release(); a.wake = null; } } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && a.on && !a.wake) a.requestWake(); });
  return a;
}

// Ordem de gravidade. Sem dados = tratado como crítico.
export const RANK = { outside: 0, warning: 1, intervention: 2, critical: 3, unknown: 3 };

// Tela cheia por alguns segundos quando o alerta piora (toque para fechar).
export function flash(el, level, text) {
  el.className = 'flash show ' + level; el.querySelector('strong').textContent = text;
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3500);
}
