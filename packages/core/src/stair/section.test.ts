import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { allStairs } from './geometry.ts';
import { stairCut } from './section.ts';
import { effectiveFrame } from '../section/frame.ts';

const K = 'katalog-schodiste 26';

function sectionThrough(y: number, direction: 'left' | 'right') {
  const m = buildSample(findSample('schodiste-rovne')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
  const r = ed.execute('section.create', { start: { x: -500, y }, end: { x: 7500, y }, direction });
  if (!r.ok) throw new Error(r.error.message);
  const id = r.created[0]!;
  const stairId = allStairs(ed.model)[0]!.id;
  return drawSection(ed.model, id).primitives.filter((p) => p.source.elementId === stairId);
}

describe(`${K}: schodiště v řezu a pohledu`, () => {
  it(`${K}: řez osou ramene – průřez ramene (obrys řezu)`, () => {
    // Obrys řezu se skládá s navazujícími konstrukcemi (wall/cut-lines.ts) – kontrolujeme průřez sám.
    const m = buildSample(findSample('schodiste-rovne')!, sequentialIds());
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
    const r = ed.execute('section.create', { start: { x: -500, y: 900 }, end: { x: 7500, y: 900 } });
    if (!r.ok) throw new Error(r.error.message);
    const sec = ed.model.sections[r.created[0]!]!;
    const pieces = stairCut(
      ed.model,
      allStairs(ed.model)[0]!,
      effectiveFrame(ed.model.sectionPresets, sec),
      null,
    );
    expect(pieces).toHaveLength(1);
    // Zuby 17 stupňů: obrys má desítky vrcholů, výška = výška posledního nášlapu.
    const outer = pieces[0]!.shapes[0]!.outer;
    expect(outer.length).toBeGreaterThan(30);
    expect(Math.max(...outer.map((p) => p.y))).toBeCloseTo(17 * (3000 / 18), 3);
  });

  it(`${K}: řez vedle schodiště – schodiště v pohledu (hrany stupňů), bez řezu`, () => {
    const ps = sectionThrough(2500, 'right');
    expect(ps.some((p) => p.source.role === 'pohledová hrana')).toBe(true);
    expect(ps.some((p) => p.source.role === 'obrys')).toBe(false);
  });
});
