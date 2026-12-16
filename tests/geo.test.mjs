// Rodar com: node --test tests/geo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/geo.js';

const P = { gpsAcc: 0, margin: 0, reach: 0, critical: 200, intervention: 250, warning: 300 };

test('diâmetro de 50 ha ≈ 798 m', () => {
  assert.ok(Math.abs(G.diameter(50) - 797.9) < 0.5);
});

test('turma 20 blocos de 3,27 m ocupa 65,4 m', () => {
  const c = G.crew(40, 'right', 3.27, 20, 800);
  assert.ok(Math.abs((c.front - c.rear) - 65.4) < 1e-9);
});

test('limite crítico: 199 m é crítico, 201 m é intervenção', () => {
  const c = G.crew(10, 'right', 10, 5, 2000); // frente em 100 m
  assert.equal(G.classify(100 + 199, c, P).level, 'critical');
  assert.equal(G.classify(100 + 201, c, P).level, 'intervention');
  assert.equal(G.classify(100 + 260, c, P).level, 'warning');
  assert.equal(G.classify(100 + 301, c, P).level, 'outside');
});

test('erro de GPS e alcance da máquina são descontados', () => {
  const c = G.crew(10, 'right', 10, 5, 2000);
  assert.equal(G.classify(100 + 210, c, { ...P, gpsAcc: 5, reach: 5 }).level, 'critical');
});

test('máquina atrás da turma é crítico (retaguarda)', () => {
  const c = G.crew(30, 'right', 10, 5, 2000); // frente 300, retaguarda 250
  const g = G.classify(100, c, P);
  assert.equal(g.level, 'critical'); assert.equal(g.reason, 'rear');
});

test('sentido esquerda espelha o cálculo', () => {
  const c = G.crew(61, 'left', 10, 5, 2000); // frente em 600
  assert.equal(G.classify(600 - 199, c, P).level, 'critical');
  assert.equal(G.classify(600 - 350, c, P).level, 'outside');
});

test('frente projetada avança com o tempo e reduz a separação', () => {
  const c = G.crew(10, 'right', 10, 5, 2000);
  const p = G.project(c, 15, 80, 2000); // 15 min a 80 m/h = 20 m
  assert.ok(Math.abs(p.front - 120) < 1e-9);
  assert.equal(G.classify(100 + 215, c, P).level, 'intervention');
  assert.equal(G.classify(100 + 215, p, P).level, 'critical');
});

test('frente projetada não passa da borda do pivô', () => {
  const c = G.crew(195, 'right', 10, 5, 2000);
  assert.equal(G.project(c, 600, 80, 2000).front, 2000);
});

test('pivô simulado: GPS no centro cai em x = D/2', () => {
  const f = G.circleField({ lat: -18, lon: -48 }, 50, 30);
  const q = G.gpsToField(-18, -48, f);
  assert.ok(Math.abs(q.x - f.D / 2) < 0.5);
  assert.ok(Math.abs(f.areaHa - 50) < 0.5);
});

test('pivô real a partir de polígono: dimensões coerentes', () => {
  // quadrado de ~0,01° (≈1,1 km) com linhas norte-sul
  const ring = [[-48, -18], [-47.99, -18], [-47.99, -17.99], [-48, -17.99], [-48, -18]];
  const f = G.polygonField(ring, 0);
  assert.ok(Math.abs(f.D - 1058) < 5);
  const r = G.vRange(f, f.D / 2);
  assert.ok(r && Math.abs((r[1] - r[0]) - 1112) < 5);
});

test('bloco 1 no lado oposto: girar 180° leva o bloco 1 para o outro lado do pivô', () => {
  const c = { lat: -18.17, lon: -47.95 };
  const oeste = G.circleField(c, 50, G.effAz({ az: 0, b1: 0 })), leste = G.circleField(c, 50, G.effAz({ az: 0, b1: 1 }));
  const pOeste = { lat: c.lat, lon: c.lon - 0.003 };            // ponto ~317 m a oeste do centro
  const xa = G.gpsToField(pOeste.lat, pOeste.lon, oeste).x, xb = G.gpsToField(pOeste.lat, pOeste.lon, leste).x;
  assert.ok(xa < oeste.D / 2, 'com b1=0 o oeste fica perto do bloco 1');
  assert.ok(xb > leste.D / 2, 'com b1=1 o oeste fica longe do bloco 1');
  assert.equal(G.sideBearing(0, 0), 270); assert.equal(G.sideBearing(0, 1), 90);
});

test('largura da Puller: 3 blocos de 3,27 m descontam 4,9 m da distância', () => {
  assert.ok(Math.abs(G.reachOf({ machineBlocks: 3, width: 3.27 }) - 4.905) < 1e-9);
  assert.equal(G.reachOf({ reach: 5, width: 3.27 }), 5); // configuração antiga continua valendo
});
