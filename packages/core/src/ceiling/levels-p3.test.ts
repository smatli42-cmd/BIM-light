// Úrovně a rovná čela (návrh podhledů, etapa P3): plochy z makety, čela po posunu a smazání, výšky, stěny a kontroly.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { sectionShapes } from '../section/pick.ts';
import type { Section } from '../section/types.ts';
import { ceilingFaces } from './edge-bodies.ts';
import { ceilingEdges } from './edges.ts';
import { boxOf } from './level-box.ts';
import { ceilingSummary } from './summary.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P3';
const M2 = 1e6;

/** Hláška odmítnutého příkazu. */
function refused(f: ReturnType<typeof flat>['f'], name: string, params: unknown): string {
  const r = f.editor.execute(name, params);
  return r.ok ? 'prošlo' : r.error.message;
}

/** Obývák z makety: pás 500, sníženina 3 600 × 1 500 v rohu a ostrůvek 1 800 × 900 nad stolem. */
function living(create: Record<string, unknown> = {}) {
  const t = flat();
  const ceilingId = t.add({ clearHeight: 2650, ...create });
  const level = (p: Record<string, unknown>) => t.f.run('ceiling.addLevel', { ceilingId, ...p })[0] as Id;
  const drop = level({
    kind: 'drop',
    name: 'Nad linkou',
    points: box(0, 3500, 3600, 5000),
    clearHeight: 2400,
  });
  const island = level({
    kind: 'island',
    center: vec(1900, 2300),
    width: 1800,
    depth: 900,
    clearHeight: 2400,
  });
  const band = level({ kind: 'band', width: 500, clearHeight: 2500 });
  const s = () => t.ceiling(ceilingId);
  const sum = () => ceilingSummary(t.f.model, s());
  const areas = () => sum().levels.map((l) => Number((l.area / M2).toFixed(2)));
  return { ...t, ceilingId, level, drop, island, band, s, sum, areas };
}

describe(`${P}: úrovně`, () => {
  it(`${P}: plochy z makety 18,84 / 8,70 / 5,40 / 1,62 m² (u jižní stěny pruh 200 mm na záclonový kaslík)`, () => {
    // Kaslík přijde s P4; do té doby stejné místo vynechá vlastní obrys.
    const t = living({ points: box(0, 200, 7200, 5000) });
    expect(t.areas()).toEqual([18.84, 8.7, 5.4, 1.62]);
    expect(t.sum().area / M2).toBeCloseTo(34.56, 2);
  });

  it(`${P}: podhled přes celou místnost dá dohromady 36 m² a objem po úrovních`, () => {
    const t = living();
    expect(t.areas()).toEqual([20.08, 8.9, 5.4, 1.62]);
    const volume = 20.08 * 2.65 + 8.9 * 2.5 + 7.02 * 2.4;
    expect((t.sum().room?.volume ?? 0) / 1e9).toBeCloseTo(volume, 2);
    expect(t.sum().room?.clear).toBe(2400);
  });

  it(`${P}: pás se vloží pod ostatní úrovně, druhý nejde a pořadí jde změnit`, () => {
    const t = living();
    expect(t.s().levels.map((l) => l.name)).toEqual(['Základní', 'Pás po obvodu', 'Nad linkou', 'Ostrůvek']);
    expect(refused(t.f, 'ceiling.addLevel', { ceilingId: t.ceilingId, kind: 'band' })).toContain('už tu je');
    t.f.run('ceiling.orderLevel', { ceilingId: t.ceilingId, levelId: t.band, above: t.island });
    // Pás nahoře ukrojí ze sníženiny pruh po stěnách.
    expect(t.areas()).toEqual([20.08, 3.1, 1.62, 11.2]);
  });

  it(`${P}: výchozí výšky – pás o 150, ostrůvek o 200 mm níž, střed o 100 mm výš do mezí roštu`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    const add = (p: Record<string, unknown>) => void t.f.run('ceiling.addLevel', { ceilingId, ...p });
    add({ kind: 'band' });
    add({ kind: 'island', center: vec(2000, 2500), width: 1000, depth: 1000 });
    add({ kind: 'raise', center: vec(5000, 2500), width: 1000, depth: 1000 });
    const type = t.ceiling(ceilingId).type;
    const heights = ceilingSummary(t.f.model, t.ceiling(ceilingId)).levels.map((l) => l.clearHeight);
    expect(heights).toEqual([2650, 2500, 2450, Math.min(2750, 2800 - type.minDrop)]);
  });
});

describe(`${P}: rovná čela`, () => {
  it(`${P}: čelo je kolem ostrůvku, po posunu jde s ním a po smazání zmizí`, () => {
    const t = living();
    const around = () => ceilingEdges(t.f.model, t.s()).filter((e) => e.levelId === t.island);
    const xs = () => around().flatMap((e) => [e.a.x, e.b.x]);
    expect(around()).toHaveLength(4);
    expect(around().every((e) => e.bottom === 2400 && e.top === 2650)).toBe(true);
    expect([Math.min(...xs()), Math.max(...xs())]).toEqual([1000, 2800]);
    t.f.run('ceiling.moveLevel', {
      ...{ ceilingId: t.ceilingId, levelId: t.island },
      vector: { x: 1500, y: 0 },
    });
    expect([Math.min(...xs()), Math.max(...xs())]).toEqual([2500, 4300]);
    t.f.run('ceiling.deleteLevel', { ceilingId: t.ceilingId, levelId: t.island });
    expect(around()).toEqual([]);
    expect(t.areas()).toEqual([21.7, 8.9, 5.4]);
  });

  it(`${P}: hrany jdou po dvojicích úrovní s délkou a výškou; u stěny čelo není`, () => {
    const rows = living()
      .sum()
      .edges.map((e) => [e.lower.name, e.upper?.name, Math.round(e.length), e.height]);
    expect(rows).toEqual(
      expect.arrayContaining([
        ['Ostrůvek', 'Základní', 5400, 250],
        ['Pás po obvodu', 'Základní', 2 * (6200 + 4000) - 3100 - 1000, 150],
        ['Nad linkou', 'Základní', 3100 + 1000, 250],
        ['Nad linkou', 'Pás po obvodu', 500 + 500, 100],
      ]),
    );
    expect(rows).toHaveLength(4);
  });

  it(`${P}: stejná výška vedle sebe čelo nemá, volný okraj ho má až ke stropu`, () => {
    const t = living();
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId: t.island, clearHeight: 2650 });
    expect(ceilingEdges(t.f.model, t.s()).some((e) => e.levelId === t.island)).toBe(false);
    t.f.run('ceiling.setOutline', { ceilingId: t.ceilingId, points: box(0, 200, 7200, 5000) });
    const free = ceilingEdges(t.f.model, t.s()).filter((e) => !e.upper);
    expect(free.map((e) => [e.a.y, e.b.y, e.top])).toEqual([[200, 200, 2800]]);
  });

  it(`${P}: deska čela stojí na nižší straně a sahá na vršek vyšší desky`, () => {
    const t = living();
    const [face] = ceilingFaces(t.f.model, t.s()).filter((x) => x.levelId === t.island);
    expect([face?.z0, face?.z1]).toEqual([2412.5, 2662.5]);
    expect(face?.polygons).toHaveLength(1);
    expect(face?.polygons[0]?.holes).toHaveLength(1);
  });

  it(`${P}: řez má svislé čelo ostrůvku i výšky všech protnutých úrovní`, () => {
    const t = living();
    const [sid = ''] = t.f.run('section.create', { start: vec(1900, -800), end: vec(1900, 5800), scale: 20 });
    t.f.run('section.update', { sectionId: sid, styleId: t.f.style('Projekt') });
    const texts = drawSection(t.f.model, sid).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    // Maketa: popsaný je každý kus řezu – pás u oken, základní před stolem a za ním, ostrůvek a sníženina.
    const heights = texts.filter((x) => /^\+2,[456]/.test(x)).sort();
    expect(heights).toEqual(['+2,400', '+2,400', '+2,500', '+2,650', '+2,650']);
    const cut = sectionShapes(t.f.model, t.f.model.sections[sid] as Section).find(
      (x) => x.id === t.ceilingId && x.depth === -1,
    );
    const upright = (cut?.shapes ?? []).filter((q) => {
      const b = boxOf(q.outer);
      return b.x1 - b.x0 < 13 && b.y1 - b.y0 > 200;
    });
    // Dvě čela ostrůvku a jedno sníženiny nad linkou.
    expect(upright.length).toBeGreaterThanOrEqual(3);
  });
});

describe(`${P}: rozměry, odstupy a meze`, () => {
  it(`${P}: odstup číslem úroveň posune, rozměr zůstane; šířka drží levý horní roh`, () => {
    const t = living();
    const ref = { ceilingId: t.ceilingId, levelId: t.island };
    const now = () => t.sum().levels.find((l) => l.id === t.island)?.box;
    expect(now()).toEqual({
      width: 1800,
      depth: 900,
      gaps: { left: 1000, right: 4400, top: 2250, bottom: 1850 },
    });
    t.f.run('ceiling.updateLevel', { ...ref, right: 300, bottom: 0 });
    expect(now()?.gaps).toEqual({ left: 5100, right: 300, top: 4100, bottom: 0 });
    t.f.run('ceiling.updateLevel', { ...ref, width: 2500 });
    expect(now()).toMatchObject({ width: 2500, depth: 900, gaps: { right: 0, bottom: 0 } });
    expect(refused(t.f, 'ceiling.updateLevel', { ...ref, left: 6000 })).toContain('Hodnota jde od 0 do');
    expect(refused(t.f, 'ceiling.updateLevel', { ...ref, width: 150 })).toContain('Hodnota jde od 200 do');
    expect(refused(t.f, 'ceiling.updateLevel', { ...ref, clearHeight: 1900 })).toContain('Hodnota jde od');
    t.f.run('ceiling.moveLevel', { ...ref, to: 'roomAxis' });
    expect(now()?.gaps).toMatchObject({ left: 2350, right: 2350, top: 2050, bottom: 2050 });
  });

  it(`${P}: ostrůvek podle stolu převezme jeho polohu i rozměr, bez stolu to řekne`, () => {
    const t = living();
    const ref = { ceilingId: t.ceilingId, levelId: t.island, to: 'table' };
    expect(refused(t.f, 'ceiling.moveLevel', ref)).toContain('žádný stůl');
    t.f.run('item.place', { storeyId: t.f.storeyId, template: 'table', point: vec(5000, 2000) });
    t.f.run('ceiling.moveLevel', ref);
    const b = t.sum().levels.find((l) => l.id === t.island)?.box;
    expect((b?.width ?? 0) * (b?.depth ?? 0)).not.toBe(1800 * 900);
  });

  it(`${P}: kontrola hlásí podíl pod 2 500 mm (v maketě 20 %), okraj roštu podle úrovně a zakrytou úroveň`, () => {
    const t = living();
    expect(Math.round((t.sum().room?.lowShare ?? 0) * 100)).toBe(20);
    expect(t.sum().issues).toEqual([]);
    const ref = { ceilingId: t.ceilingId };
    t.f.run('ceiling.updateLevel', { ...ref, levelId: t.band, clearHeight: 2450 });
    t.f.run('ceiling.updateLevel', { ...ref, levelId: t.island, width: 6000, depth: 4000 });
    expect(t.sum().issues.map((i) => i.message)).toEqual([expect.stringMatching(/^Pod 2 500 mm je \d+ %/)]);
    t.f.run('ceiling.updateLevel', { ...ref, levelId: t.island, clearHeight: 2100 });
    expect(t.sum().issues[0]?.message).toContain('Nejnižší místo má 2 100 mm');
    t.f.run('ceiling.updateLevel', { ...ref, levelId: t.island, clearHeight: 2770 });
    expect(t.sum().issues.at(-1)?.message).toContain('Ostrůvek: pod stropem zbývá 30 mm');
    t.f.run('ceiling.moveLevel', { ...ref, levelId: t.island, vector: { x: 20000, y: 0 } });
    expect(t.sum().issues.find((i) => i.kind === 'covered')?.message).toContain('Ostrůvek');
  });
});

describe(`${P}: skladba, stěny a posun`, () => {
  it(`${P}: úroveň má vlastní skladbu; skladba celého podhledu výjimky smaže`, () => {
    const t = living();
    const ref = { ceilingId: t.ceilingId };
    const marks = () => t.s().levels.map((l) => l.type.mark);
    t.f.run('ceiling.updateLevel', { ...ref, levelId: t.drop, typeId: 'po2' });
    expect(marks()).toEqual(['PO1', 'PO1', 'PO2', 'PO1']);
    // Jen základní: ostatní si nechají svou.
    t.f.run('ceiling.updateLevel', { ...ref, levelId: 'base', typeId: 'po3' });
    expect(marks()).toEqual(['PO3', 'PO1', 'PO2', 'PO1']);
    const used = t.s().type.id;
    expect(refused(t.f, 'ceilingType.delete', { typeId: t.s().levels[2]?.type.id })).toContain('používá');
    t.f.run('ceiling.update', { ceilingIds: [t.ceilingId], typeId: used });
    expect(marks()).toEqual(['PO3', 'PO3', 'PO3', 'PO3']);
    expect(t.s().ceiling.levels?.some((l) => l.typeId)).toBe(false);
  });

  it(`${P}: posunutá stěna bere s sebou stranu úrovně, která na ní leží; posunutá místnost všechny`, () => {
    const t = living();
    const now = (id: Id) => t.sum().levels.find((l) => l.id === id)?.box;
    // Levá stěna místnosti (vnitřní líc x = 0) o 400 mm ven.
    const left = t.walls.find((id) => {
      const w = t.f.model.elements[id];
      return w?.category === 'wall' && w.path.start.x < 200 && w.path.end.x < 200;
    }) as Id;
    t.f.run('selection.move', { wallIds: [left], vector: { x: -400, y: 0 } });
    expect(now(t.drop)).toMatchObject({ width: 4000, gaps: { left: 0, top: 0 } });
    expect(now(t.island)).toMatchObject({ width: 1800, gaps: { left: 1400 } });
    const before = now(t.island);
    t.f.run('selection.move', { wallIds: t.walls, roomIds: [t.roomId], vector: { x: 3000, y: 1000 } });
    expect(now(t.island)).toEqual(before);
  });

  it(`${P}: vlastní obrys se posouvá i kopíruje s úrovněmi`, () => {
    const t = living({ points: box(0, 200, 7200, 5000) });
    const before = t.areas();
    t.f.run('selection.move', { ceilingIds: [t.ceilingId], vector: { x: 0, y: -200 } });
    expect(t.areas()).toEqual(before);
    t.f.run('selection.move', { ceilingIds: [t.ceilingId], vector: { x: 0, y: 0, z: -50 } });
    expect(t.sum().levels.map((l) => l.clearHeight)).toEqual([2600, 2450, 2350, 2350]);
  });

  it(`${P}: vodorovný posun podhledu vázaného na místnost se odmítne s vysvětlením, ve výběru se ohlásí`, () => {
    const t = living();
    const v = { x: 500, y: 0 };
    expect(refused(t.f, 'selection.move', { ceilingIds: [t.ceilingId], vector: v })).toContain(
      'drží obrys místnosti',
    );
    const own = t.add({ points: box(9000, 0, 10000, 1000), storeyId: t.f.storeyId });
    const r = t.f.editor.execute('selection.move', { ceilingIds: [t.ceilingId, own], vector: v });
    expect(r).toMatchObject({ ok: true, notes: [expect.stringContaining('zůstal na místě')] });
  });
});
