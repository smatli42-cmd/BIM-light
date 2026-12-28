// Testovací scéna Editoru 2D ED2b (docs/STAV-editor-2d.md, akceptační list ED2b): hladiny s vlastnostmi čáry
// (Osy čerchovaně modře 0,18, Bourání čárkovaně červeně 0,5, Obrys 0,35), symbol Sloup s kresbou „Dle hladiny“
// a jednou čárou s vlastní tloušťkou; v půdorysu tytéž hladiny, ať je vidět, že platí všude. Data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const BY_LAYER = { pen: null, color: null, lineType: null };

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  kind: 'polyline',
  path: { points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)], bulges: [0, 0, 0, 0], closed: true },
});

function layers(c: SampleContext) {
  const [osy] = c.run('annotationLayer.create', {
    name: 'Osy',
    pen: 2,
    color: '#1565c0',
    lineType: 'dash-dot',
  });
  const [bour] = c.run('annotationLayer.create', {
    name: 'Bourání',
    pen: 5,
    color: '#d32f2f',
    lineType: 'dashed',
  });
  const [obrys] = c.run('annotationLayer.create', { name: 'Obrys', pen: 4 });
  return { osy: osy ?? '', bour: bour ?? '', obrys: obrys ?? '' };
}

export const EDITOR_2D_ED2B_SCENE: Sample = {
  key: 'ed2b',
  title: 'Editor 2D à la AutoCAD (hladiny, Vlastnosti, typy čar s náhledem)',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Přepínač ed2b. Panel vpravo › Knihovna › Symboly 2D › Sloup (tužka): vlevo paleta (Kreslit, Šrafy, Blok, Upravit, ' +
    'Text, Kóta), vpravo Hladiny a Vlastnosti. Kresba sloupu je „Dle hladiny“: v Hladinách vyber Osy a změň ' +
    'barvu nebo typ čáry – osy se překreslí. ● nastaví aktuální hladinu, nová čára se nakreslí na ni. Vyber ' +
    'čáru: Vlastnosti ukáží Barva / Hladina / Typ čáry / Tloušťka; rozbal Typ čáry – každá položka má náhled. ' +
    'Oko skryje hladinu v okně, zámek ji zamkne. Tytéž hladiny platí v půdorysu (čáry vpravo dole).',
  build(c) {
    const L = layers(c);
    // Stěna jen pro orientaci (kresba není prvek stavby).
    c.line(vec(-1000, -3500), vec(-1000, 0));
    const st = { storeyId: c.storeyId };
    const on = (layer: string) => ({ ...BY_LAYER, annotationLayerId: layer });
    c.run('draft.create', {
      ...st,
      shape: { kind: 'line', a: vec(0, -2000), b: vec(6000, -2000) },
      ...on(L.osy),
    });
    c.run('draft.create', { ...st, shape: box(0, -3200, 6000, -2600), ...on(L.bour) });
    c.run('draft.create', {
      ...st,
      shape: { kind: 'text', at: vec(0, -1500), text: 'Hladiny Osy a Bourání (Dle hladiny)', height: 3.5 },
    });
    column(c, L);
  },
};

/** Symbol Sloup (mm papíru): obrys na hladině Obrys, osy na hladině Osy, jedna čára s vlastní tloušťkou. */
function column(c: SampleContext, L: ReturnType<typeof layers>) {
  const [id] = c.run('block.create', { name: 'Sloup', purpose: 'symbol', units: 'paper' });
  if (!id) return;
  const at = { blockId: id };
  c.run('draft.create', { ...at, shape: box(-5, -5, 5, 5), ...BY_LAYER, annotationLayerId: L.obrys });
  for (const [a, b] of [
    [vec(-9, 0), vec(9, 0)],
    [vec(0, -9), vec(0, 9)],
  ] as const)
    c.run('draft.create', { ...at, shape: { kind: 'line', a, b }, ...BY_LAYER, annotationLayerId: L.osy });
  // Vlastní tloušťka 0,13 přebije hladinu (barva a typ zůstanou z hladiny Bourání).
  c.run('draft.create', {
    ...at,
    shape: { kind: 'line', a: vec(-5, -5), b: vec(5, 5) },
    ...BY_LAYER,
    pen: 1,
    annotationLayerId: L.bour,
  });
}
