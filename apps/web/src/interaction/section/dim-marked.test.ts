// Kóta v řezu u čáry vrstvy zvolené ve skladbě (docs/editor-typu-skladby.md 33): dvě hranice blíž než pár pixelů –
// přednost má ta se zapnutou čárou, druhou nabídne Tab. Bez zapnuté čáry se nic nemění.
import { layerLines, lineRun, lineZ, type Id, type Model, type SectionLayerLine } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { driveSection, sampleSession } from '../../testing/section-driver.ts';

const P = 'editor-typu-skladby 33 / kóta na čáru vrstvy';
type Kind = 'wall' | 'slab' | 'roof';
const KINDS: readonly [Kind, string][] = [
  ['wall', 'stěna'],
  ['slab', 'deska'],
  ['roof', 'šikmá střecha'],
];

/** Řez ukázkou kót, kde má vnitřní vrstva prvku 2 mm a volitelně čáru; `d` ve zvětšení, kde jsou to necelé 2 px. */
function scene(kind: Kind, edge: 'inner' | 'outer' | null) {
  const s = sampleSession('koty-rez');
  const sec = Object.values(s.model.sections).find((x) => x.kind === 'section')!;
  const cut = new Set(layerLines(s.model, sec).map((l) => l.elementId));
  const el = Object.values(s.model.elements).find((e) => e.category === kind && cut.has(e.id)) as {
    id: Id;
    typeId: Id;
  };
  const layers = layersOf(s.model, kind, el.typeId);
  // Vrstva, která má z obou stran aspoň 13 mm skladby.
  const sum = (from: number, to: number) => layers.slice(from, to).reduce((n, t) => n + t, 0);
  const layerIndex = layers.findIndex((_, i) => sum(0, i) >= 13 && sum(i + 1, layers.length) >= 13);
  expect(layerIndex).toBeGreaterThan(0);
  const change = { typeId: el.typeId, layerIndex, thickness: 2, ...(edge && { line: edge }) };
  expect(s.run(`${kind}Type.updateLayer`, change).ok).toBe(true);
  const d = driveSection(s, sec.id);
  d.v.s = 0.9;
  // Hranice u stěny od referenčního líce, u desky a střechy shora.
  const n = layers.length;
  const low = kind === 'wall' ? layerIndex : n - layerIndex;
  const high = kind === 'wall' ? layerIndex + 1 : n - layerIndex - 1;
  const own = layerLines(s.model, sec).filter((l) => l.elementId === el.id);
  const line = (k: number) => own.find((l) => l.boundary === k && (kind !== 'roof' || l.a.y < l.b.y))!;
  s.setTool('dimension');
  return { s, d, inner: line(low), outer: line(high) };
}

function layersOf(m: Model, kind: Kind, typeId: Id): readonly number[] {
  if (kind === 'wall') return m.wallTypes[typeId]!.bands[0]!.layers.map((l) => l.thickness);
  const type = kind === 'slab' ? m.slabTypes[typeId]! : m.roofTypes[typeId]!;
  return m.compositions[type.compositionId]!.layers.map((l) => l.thickness);
}

type Driver = ReturnType<typeof scene>['d'];
/** Místo na čáře asi ve čtvrtině její délky, kde se nic jiného nekříží. */
const spot = (l: SectionLayerLine) => {
  const x = l.a.x + (l.b.x - l.a.x) * 0.23;
  return lineRun(l) === 'vertical' ? { x: l.a.x, y: l.a.y + (l.b.y - l.a.y) * 0.77 } : { x, y: lineZ(l, x) };
};
/** Čára, kterou teď nástroj zvýrazňuje (bod na ní). */
const lit = (d: Driver) => {
  const p = d.overlay().prims?.[0];
  return p?.kind === 'line' ? p.points[0]! : null;
};
const onLine = (l: SectionLayerLine, p: { x: number; y: number } | null) =>
  !!p && Math.abs(lineRun(l) === 'vertical' ? p.x - l.a.x : p.y - lineZ(l, p.x)) < 0.01;

describe(P, () => {
  for (const [kind, name] of KINDS) {
    it(`${P}: ${name} – klik na kteroukoli z obou hranic vezme tu se zapnutou čárou, Tab druhou`, () => {
      for (const edge of ['inner', 'outer'] as const) {
        const { d, inner, outer } = scene(kind, edge);
        const [want, other] = edge === 'inner' ? [inner, outer] : [outer, inner];
        for (const at of [spot(want), spot(other)]) {
          d.move(at.x, at.y);
          expect(onLine(want, lit(d)), `${edge}`).toBe(true);
          d.key('Tab');
          expect(onLine(other, lit(d)), `${edge}, Tab`).toBe(true);
          d.key('Tab');
          expect(onLine(want, lit(d)), `${edge}, druhý Tab`).toBe(true);
          d.press();
          d.release();
          const pick = d.overlay().picks?.[0];
          expect(onLine(want, pick as { x: number; y: number }), `${edge}, klik`).toBe(true);
          d.key('Escape');
        }
      }
    });

    it(`${P}: ${name} – bez zapnuté čáry se bere nejbližší hranice a Tab nic nedělá`, () => {
      const { d, inner, outer } = scene(kind, null);
      for (const l of [inner, outer]) {
        const at = spot(l);
        d.move(at.x, at.y);
        expect(onLine(l, lit(d))).toBe(true);
        d.key('Tab');
        expect(onLine(l, lit(d))).toBe(true);
      }
    });
  }

  it(`${P}: čára vypnutá v sadě nebo hranice dál od sebe přednost nemá`, () => {
    const { s, d, inner, outer } = scene('roof', 'inner');
    const at = spot(outer);
    d.v.s = 4;
    d.move(at.x, at.y);
    expect(onLine(outer, lit(d))).toBe(true);
    d.v.s = 0.9;
    d.move(at.x, at.y);
    expect(onLine(inner, lit(d))).toBe(true);
    const styleId = Object.values(s.model.sections).find((x) => x.kind === 'section')!.styleId;
    expect(s.run('display.setItems', { styleId, items: { 'roof.mark': { visible: false } } }).ok).toBe(true);
    d.move(at.x + 1, at.y + 0.84);
    d.move(at.x, at.y);
    expect(onLine(outer, lit(d))).toBe(true);
  });

  it(`${P}: Tab vybere druhou hranici klikem a s rozdělanou šikmou kótou mimo čáru dál mění směr`, () => {
    const { s, d, inner, outer } = scene('roof', 'inner');
    const at = spot(inner);
    d.move(at.x, at.y);
    d.key('Tab');
    d.press();
    d.release();
    expect(onLine(outer, d.overlay().picks?.[0] as { x: number; y: number })).toBe(true);
    d.move(at.x, at.y + 900);
    d.key('Tab');
    expect(s.options.slopeDimDir).toBe('vertical');
  });
});

describe(`${P}: ukázka cara-vrstvy`, () => {
  it(`${P}: kóta od horního líce střechy k čáře fólie ukáže míru k nakreslené čáře`, () => {
    const s = sampleSession('cara-vrstvy');
    const sec = Object.values(s.model.sections).find((x) => x.name === 'Řez střechou')!;
    const d = driveSection(s, sec.id);
    const own = layerLines(s.model, sec).filter((l) => lineRun(l) === 'sloped' && l.a.y < l.b.y);
    const film = own.find((l) => l.marked)!;
    const face = own.find((l) => l.elementId === film.elementId && l.boundary === 0)!;
    const depth = Math.abs((lineZ(face, 5000) - lineZ(film, 5000)) * Math.cos((35 * Math.PI) / 180));
    for (const off of [-1.5, 0, 1.5, 3]) {
      d.v.s = 1;
      s.setTool('dimension');
      d.click(5000, lineZ(face, 5000));
      d.click(5000, lineZ(film, 5000) + off);
      d.click(4000, lineZ(face, 4000) + 900);
      const dims = (s.editor.query('sectionDim.list', { sectionId: sec.id }) as { data: { value: number }[] })
        .data;
      expect(dims.at(-1)?.value, `vedle o ${off}`).toBeCloseTo(depth, 1);
    }
  });
});
