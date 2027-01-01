// Běžná kóta v pohledu / řezu k nábytku (pokyn uživatele 2026-12-12: „okotovat i osy policek abych mohl
// udelat retezovou kotu ale nemusel do ni pridavat tloustku lamina … U kot musi fungovat odkazove cary jako
// u normalnich kot“): osy polic jako cíle výškové i svislé kóty, řetěz jedním příkazem (jeden krok Zpět),
// odkazové čáry od dílce ke kótovací čáře.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { levelTargets } from '../level-dim/targets.ts';
import { sectionDimValue } from '../section-dim/points.ts';
import { sideTargets } from '../section-dim/value.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

const P = 'pokyn uživatele 2026-12-12 / kóty nábytku v pohledu';

function scene() {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    shelves: 4,
  });
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(1500, -1000),
    direction: 'left',
    kind: 'elevation',
  });
  return { f, cid: cid as string, sid: sid as string };
}

/** Vodorovné dílce (dno, police, strop) zdola nahoru. */
const flats = (f: ReturnType<typeof fixture>, cid: string) =>
  f.model.cabinets[cid]!.boards.filter((b) => b.orientation === 'flat').sort((a, b) => a.z - b.z);

describe(P, () => {
  it(`${P}: osy polic a boků jsou cíle kóty (výšková i po výkrese)`, () => {
    const { f, cid, sid } = scene();
    const s = f.model.sections[sid]!;
    const shelf = flats(f, cid)[1]!;
    const lv = levelTargets(f.model, sid).find(
      (t) => t.ref.kind === 'board' && t.ref.boardId === shelf.id && t.ref.edge === 'axis',
    );
    expect(lv?.z).toBeCloseTo(shelf.z + shelf.thickness / 2, 3);
    const axes = sideTargets(f.model, s).filter((t) => t.ref.kind === 'side' && t.ref.side === 'axis');
    expect(axes.length).toBeGreaterThan(0);
  });

  it(`${P}: řetěz po osách šesti vodorovných dílců jedním příkazem – rozteče bez tloušťky lamina`, () => {
    const { f, cid, sid } = scene();
    const fl = flats(f, cid);
    expect(fl.length).toBe(6);
    const ref = (i: number) => ({ kind: 'board', cabinetId: cid, boardId: fl[i]!.id, edge: 'axis' });
    const before = Object.keys(f.model.sectionDims).length;
    f.run('sectionDim.create', {
      sectionId: sid,
      a: ref(0),
      b: ref(1),
      chain: [2, 3, 4, 5].map(ref),
      offset: 1300,
    });
    const s = f.model.sections[sid]!;
    const made = Object.values(f.model.sectionDims).slice(before);
    const axis = fl.map((b) => b.z + b.thickness / 2);
    const steps = axis.slice(1).map((z, i) => Math.round(z - axis[i]!));
    expect(made.map((d) => Math.round(sectionDimValue(f.model, s, d) ?? 0))).toEqual(steps);
    f.editor.undo();
    expect(Object.keys(f.model.sectionDims).length).toBe(before);
  });

  it(`${P}: odkazová čára vede od dílce ke kótovací čáře (s mezerou), jako u kót v půdorysu`, () => {
    const { f, cid, sid } = scene();
    const fl = flats(f, cid);
    const ref = (i: number) => ({ kind: 'board', cabinetId: cid, boardId: fl[i]!.id, edge: 'axis' });
    const [id] = f.run('sectionDim.create', { sectionId: sid, a: ref(0), b: ref(5), offset: 3000 });
    const ext = drawSection(f.model, sid).primitives.filter(
      (p) => p.source.dimensionId === id && p.source.role === 'odkazová čára' && p.kind === 'line',
    );
    expect(ext).toHaveLength(2);
    // Čára je vodorovná (kóta svislá) a dlouhá – sahá od okraje dílce až za kótovací čáru.
    for (const e of ext) {
      if (e.kind !== 'line') continue;
      const [a, b] = e.points;
      expect(Math.abs(a!.y - b!.y)).toBeLessThan(1e-6);
      expect(Math.abs(a!.x - b!.x)).toBeGreaterThan(1000);
      expect(Math.max(a!.x, b!.x)).toBeGreaterThan(3000);
    }
  });
});
