// Krov ukázkového domu (S4a, ruční trámy – generátor přijde v S4b): vrcholová vaznice pod hřebenem valbové
// střechy, nárožní krokve po nárožích a krokve v rozteči 900 mm na delších rovinách (kopie s polem).
// Body se berou z vypočtených hran střechy (referenční rovina = spodní líc krokví); jen příkazy z registru.
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import type { SampleContext } from './types.ts';

const RAFTER_STEP = 900;

export function houseKrov(c: SampleContext, roofId: string) {
  const roof = c.model.elements[roofId] as Roof | undefined;
  if (!roof) return;
  const e = c.model.storeys[roof.storeyId]?.elevation ?? 0;
  const g = roofGeometry(c.model, roof);
  const at = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: Math.round(p.z - e) });
  const base = { storeyId: roof.storeyId };
  const ridge = g.lines.find((l) => l.kind === 'ridge');
  if (!ridge) return;
  c.run('beam.create', { ...base, role: 'purlin', start: at(ridge.a), end: at(ridge.b), vAlign: 'top' });
  for (const hip of g.lines.filter((l) => l.kind === 'hip'))
    c.run('beam.create', { ...base, role: 'hip', start: at(hip.a), end: at(hip.b), vAlign: 'bottom' });
  // Krokve kolmo na hřeben (po spádnici delších rovin), od okapu ke hřebeni; první pár, pak pole.
  const [x0, x1] = [Math.min(ridge.a.x, ridge.b.x), Math.max(ridge.a.x, ridge.b.x)];
  const ys = roof.outline.map((p) => p.y);
  const tan = Math.tan(((roof.edges[0]?.slope ?? 35) * Math.PI) / 180);
  const eave = (y: number) => ({ y, z: g.refZ - (roof.edges[0]?.overhang ?? 0) * tan });
  const sides = [
    eave(Math.min(...ys) - (roof.edges[0]?.overhang ?? 0)),
    eave(Math.max(...ys) + (roof.edges[0]?.overhang ?? 0)),
  ];
  const first = x0 + 100;
  const ids = sides.flatMap((s) =>
    c.run('beam.create', {
      ...base,
      role: 'rafter',
      start: at({ x: first, y: s.y, z: s.z }),
      end: at({ x: first, y: ridge.a.y, z: ridge.a.z }),
      vAlign: 'bottom',
    }),
  );
  const count = Math.floor((x1 - 100 - first) / RAFTER_STEP);
  if (count > 0) c.run('selection.copyArray', { beamIds: ids, vector: { x: RAFTER_STEP, y: 0 }, count });
  // Krokve a nárožní krokve zakončené podle střechy (okap podle úhlu okapu, hřeben, nároží).
  const all = Object.values(c.model.elements)
    .filter((e) => e.category === 'beam' && e.storeyId === roof.storeyId && e.role !== 'purlin')
    .map((e) => e.id);
  c.run('beam.cutToRoof', { beamIds: all, roofId });
}
