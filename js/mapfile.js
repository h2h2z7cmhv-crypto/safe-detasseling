// ===== Leitura de arquivos de mapa do pivô =====
// Aceita KML, GeoJSON e Shapefile (.zip com .shp/.dbf/.prj). Devolve o contorno
// do pivô como anel [[lon, lat], ...] em graus (WGS84).

export async function parseMapFile(file) {
  const name = file.name.toLowerCase();
  let ring;
  if (name.endsWith('.zip')) {
    const shp = (await import('https://esm.sh/shpjs@6')).default;
    ring = ringFromGeoJSON(await shp(await file.arrayBuffer()));
  } else {
    const text = await file.text();
    if (name.endsWith('.kml')) ring = ringFromKML(text);
    else ring = ringFromGeoJSON(JSON.parse(text));
  }
  ring = ring.map(c => [Number(c[0]), Number(c[1])]).filter(([lon, lat]) => isFinite(lon) && isFinite(lat));
  if (ring.length < 3) throw new Error('O contorno do pivô tem menos de 3 pontos.');
  if (ring.some(([lon, lat]) => Math.abs(lat) > 90 || Math.abs(lon) > 180))
    throw new Error('As coordenadas não estão em graus (WGS84). Exporte o arquivo em WGS84 / EPSG:4326 no QGIS.');
  return ring;
}

function ringFromGeoJSON(g) {
  const find = o => {
    if (!o) return null;
    if (Array.isArray(o)) { for (const x of o) { const r = find(x); if (r) return r; } return null; }
    if (o.type === 'FeatureCollection') return find(o.features);
    if (o.type === 'Feature') return find(o.geometry);
    if (o.type === 'Polygon') return o.coordinates[0];
    if (o.type === 'MultiPolygon') return o.coordinates[0][0];
    if (o.type === 'GeometryCollection') return find(o.geometries);
    return null;
  };
  const r = find(g);
  if (!r) throw new Error('Nenhum polígono encontrado no arquivo.');
  return r;
}

function ringFromKML(t) {
  const doc = new DOMParser().parseFromString(t, 'application/xml');
  const el = doc.querySelector('Polygon outerBoundaryIs coordinates') || doc.querySelector('Polygon coordinates') || doc.querySelector('coordinates');
  if (!el) throw new Error('Nenhum polígono encontrado no KML.');
  return el.textContent.trim().split(/\s+/).map(s => s.split(','));
}
