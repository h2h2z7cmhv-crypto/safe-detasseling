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
  const lw = label.length * 6.4 + 18;
  el.innerHTML = `<svg viewBox="70 70 380 398" role="img" aria-label="Mapa do pivô com a turma, a zona de exclusão e a Puller">
<defs><clipPath id="fc"><path class="fpath"/></clipPath>
<pattern id="rows" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M4 0V8" stroke="#8db49a" stroke-width=".8" opacity=".36"/></pattern>
<pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" stroke="#ffb1a8" stroke-width="2" opacity=".25"/></pattern></defs>
<path class="fpath" fill="#24583c"/>
<g clip-path="url(#fc)"><rect x="60" y="60" width="400" height="400" fill="url(#rows)"/>
<g data-k="crew">
<rect data-k="worked" y="60" height="400" fill="#15271f" opacity=".86"/>
<rect data-k="band" y="60" height="400" fill="#b7443c"/>
<rect data-k="hatch" y="60" height="400" fill="url(#hatch)"/>
<rect data-k="proj" y="60" height="400" fill="#ffa64d" opacity=".28"/>
<rect data-k="crewBand" y="60" height="400" fill="#f4cf78" opacity=".32"/>
<line data-k="rear" y1="60" y2="460" stroke="#fff" stroke-width="2.2" opacity=".95"/>
<line data-k="front" y1="60" y2="460" stroke="#ffcf75" stroke-width="3.2" stroke-dasharray="8 5" stroke-linecap="round"/>
<line data-k="projLine" y1="60" y2="460" stroke="#ffa64d" stroke-width="2"/>
<g data-k="bandText" text-anchor="middle" fill="#fff"><path data-k="arrow" d="M-19 -5H3V-13L21 0L3 13V5H-19Z" fill="#fff"/><text data-k="radius" y="33" font-size="17" font-weight="800">200 m</text><text y="46" font-size="9" font-weight="700">EXCLUSÃO</text></g>
<text data-k="crewText" text-anchor="middle" fill="#ffe7b0" font-size="9" font-weight="800">TURMA</text>
</g>
<line data-k="ghost" y1="60" y2="460" stroke="#cfd8d3" stroke-width="1.4" stroke-dasharray="3 4" opacity=".85"/>
</g>
<path class="fpath" fill="none" stroke="#789686" stroke-width="1.4"/>
<g transform="translate(430 96)"><circle r="12" fill="#10211a" stroke="#476253"/><g data-k="north"><path d="M0 -9L4 3L0 0L-4 3Z" fill="#d6e6dc"/></g><text y="25" text-anchor="middle" font-size="9" fill="#a0b5aa" font-weight="700">N</text></g>
<g data-k="machine"><circle data-k="halo" r="9" fill="#ff6258" opacity=".22"/><circle data-k="dot" r="6.5" fill="#ff6258" stroke="#fff0e9" stroke-width="2"/>
<g data-k="mlabel"><rect x="${-lw / 2}" y="-10" width="${lw}" height="20" rx="5" fill="#10211a" stroke="#8d554d"/><text y="3.5" font-size="10" fill="#ffd7d1" font-weight="750" text-anchor="middle">${label}</text></g></g>
<text data-k="dir" x="260" y="452" text-anchor="middle" fill="#d6e6dc" font-size="12" font-weight="800">—</text>
<g data-k="overlay"><rect x="95" y="239" width="330" height="42" rx="8" fill="#432320" stroke="#ff8177"/><text data-k="ovText" x="260" y="265" text-anchor="middle" fill="#ffe1dc" font-size="12" font-weight="750">—</text></g>
</svg>`;
  const q = key => el.querySelector(`[data-k="${key}"]`);

  // s: { field, crew (com confirmedFront), critical, valid, dim, ghostX, machine{x,y,acc}|null, overlay, dir }
  function draw(s) {
    const f = s.field, b = bounds(f.poly), Du = b.maxU - b.minU, Dv = b.maxV - b.minV;
    const sc = 330 / Math.max(Du, Dv, 1), cv = (b.minV + b.maxV) / 2;
    const px = x => 260 + (x - Du / 2) * sc, py = v => 260 - (v - cv) * sc;
    const d = 'M' + f.poly.map(([u, v]) => px(u - f.minU).toFixed(1) + ' ' + py(v).toFixed(1)).join('L') + 'Z';
    el.querySelectorAll('.fpath').forEach(p => p.setAttribute('d', d));
    attrs(q('north'), { transform: `rotate(${-f.az})` });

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
      attrs(q('bandText'), { transform: `translate(${(pf + edge) / 2} ${242})` }); attrs(q('arrow'), { transform: `scale(${c.sign} 1)` });
      q('radius').textContent = fmt(s.critical) + ' m';
      attrs(q('crewText'), { transform: `translate(${(cf + r) / 2 + 3} ${330}) rotate(-90)` });
    }
    const g = s.ghostX; show(q('ghost'), g != null); if (g != null) attrs(q('ghost'), { x1: px(g), x2: px(g) });
    const m = s.machine; show(q('machine'), !!m);
    if (m) {
      const mx = px(m.x), my = py(m.y);
      attrs(q('dot'), { cx: mx, cy: my }); attrs(q('halo'), { cx: mx, cy: my, r: Math.max(9, m.acc * sc) });
      attrs(q('mlabel'), { transform: `translate(${Math.max(115, Math.min(405, mx))} ${Math.min(435, my + 22)})` });
    }
    q('dir').textContent = s.dir || '';
    show(q('overlay'), !!s.overlay); if (s.overlay) q('ovText').textContent = s.overlay;
  }
  return { draw };
}
