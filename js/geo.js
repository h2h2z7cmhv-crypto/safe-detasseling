// ===== Motor geométrico (sem tela, testável) =====
// Sistema do campo: x = eixo transversal às linhas (eixo dos blocos), em metros a
// partir da borda esquerda do pivô; y = ao longo das linhas.

const RE = 6371008.8;
const rad = d => d * Math.PI / 180;

export const diameter = a => 2 * Math.sqrt(a * 10000 / Math.PI);

// Projeção local (plana) em metros a partir de uma origem. Boa para poucos km.
export function toLocal(lat, lon, o) {
  return { e: rad(lon - o.lon) * RE * Math.cos(rad(o.lat)), n: rad(lat - o.lat) * RE };
}

// Gira leste/norte para o sistema das linhas. az = direção das linhas (graus a partir do norte).
export function toField(e, n, az) {
  const a = rad(az);
  return { u: e * Math.cos(a) - n * Math.sin(a), v: e * Math.sin(a) + n * Math.cos(a) };
}

export function bounds(poly) {
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [u, v] of poly) {
    if (u < minU) minU = u; if (u > maxU) maxU = u;
    if (v < minV) minV = v; if (v > maxV) maxV = v;
  }
  return { minU, maxU, minV, maxV };
}

export function polyArea(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; s += x1 * y2 - x2 * y1; }
  return Math.abs(s) / 2;
}

const r2 = x => Math.round(x * 100) / 100;

function makeField(origin, az, poly, kind) {
  const b = bounds(poly);
  return {
    kind, origin, az,
    poly: poly.map(([u, v]) => [r2(u), r2(v)]),
    minU: b.minU, D: b.maxU - b.minU,
    areaHa: polyArea(poly) / 1e4
  };
}

// Pivô simulado: círculo com a área dada, centrado em "center".
export function circleField(center, areaHa, az) {
  const r = diameter(areaHa) / 2, poly = [];
  for (let i = 0; i < 360; i++) { const t = i / 360 * 2 * Math.PI; poly.push([r * Math.cos(t), r * Math.sin(t)]); }
  return makeField({ lat: center.lat, lon: center.lon }, az, poly, 'simulado');
}

// Pivô real: anel [[lon, lat], ...] vindo de KML/GeoJSON/Shapefile.
export function polygonField(ring, az) {
  let pts = ring.slice();
  if (pts.length > 1) { const a = pts[0], b = pts[pts.length - 1]; if (a[0] === b[0] && a[1] === b[1]) pts.pop(); }
  if (pts.length > 400) { const step = Math.ceil(pts.length / 400); pts = pts.filter((_, i) => i % step === 0); }
  const o = { lat: pts.reduce((s, p) => s + p[1], 0) / pts.length, lon: pts.reduce((s, p) => s + p[0], 0) / pts.length };
  const poly = pts.map(([lon, lat]) => { const l = toLocal(lat, lon, o), f = toField(l.e, l.n, az); return [f.u, f.v]; });
  return makeField(o, az, poly, 'real');
}

// Coordenada GPS -> sistema do campo.
export function gpsToField(lat, lon, f) {
  const l = toLocal(lat, lon, f.origin), q = toField(l.e, l.n, f.az);
  return { x: q.u - f.minU, y: q.v };
}

// Faixa de y ocupada pelo pivô numa posição x (para desenhar e simular).
export function vRange(f, x) {
  const u = x + f.minU, p = f.poly; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.length; i++) {
    const [a1, b1] = p[i], [a2, b2] = p[(i + 1) % p.length];
    if ((a1 <= u && a2 > u) || (a2 <= u && a1 > u)) { const v = b1 + (u - a1) / (a2 - a1) * (b2 - b1); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  return lo <= hi ? [lo, hi] : null;
}

export const blockCount = (f, w) => Math.ceil(f.D / w);

// Bloco 1 = primeiro bloco semeado. b1 = 0: bloco 1 no lado à esquerda das linhas
// (rumo az + 270°); b1 = 1: lado oposto. Girar 180° mantém o bloco 1 sempre à
// esquerda do mapa, numerando no sentido da plantadeira.
export const effAz = c => ((Number(c.az) || 0) + (c.b1 ? 180 : 0)) % 360;
export const sideBearing = (az, b1) => ((Number(az) || 0) + (b1 ? 90 : 270)) % 360;

// Metade da largura de trabalho da Puller (a antena GPS fica no centro da máquina).
export const reachOf = c => c.machineBlocks ? c.machineBlocks * c.width / 2 : (c.reach || 0);

// Turma: bloco b é a frente mais avançada; dir = sentido de avanço.
export function crew(b, dir, w, n, D) {
  const sign = dir === 'right' ? 1 : -1;
  const front = dir === 'right' ? Math.min(b * w, D) : Math.max(0, (b - 1) * w);
  const rear = Math.max(0, Math.min(D, front - sign * n * w));
  return { sign, front, rear };
}

// Frente projetada: supõe que a turma avançou na velocidade máxima desde a última
// confirmação. Esquecer de atualizar faz o alerta chegar MAIS CEDO, nunca mais tarde.
export function project(c, elapsedMin, rateMh, D) {
  const adv = Math.max(0, elapsedMin) * rateMh / 60;
  const front = Math.max(0, Math.min(D, c.front + c.sign * adv));
  return { ...c, confirmedFront: c.front, front, adv: Math.abs(front - c.front) };
}

// Classificação. d = separação nominal até a frente (projetada);
// dc = separação conservadora (desconta GPS, margem técnica e alcance da máquina).
export function classify(mx, c, p) {
  const d = (mx - c.front) * c.sign;
  const dc = d - p.gpsAcc - p.margin - p.reach;
  const fromRear = (mx - c.rear) * c.sign;
  let level, reason;
  if (d <= 0) { level = 'critical'; reason = fromRear < 0 ? 'rear' : 'onCrew'; }
  else if (dc <= p.critical) { level = 'critical'; reason = 'zone'; }
  else if (dc <= p.intervention) { level = 'intervention'; reason = 'intervention'; }
  else if (dc <= p.warning) { level = 'warning'; reason = 'warning'; }
  else { level = 'outside'; reason = 'outside'; }
  return { d, dc, level, reason };
}
