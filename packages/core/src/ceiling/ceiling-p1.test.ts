import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sectionContent } from '../section/content.ts';
import { drawSection } from '../section/draw.ts';
import { sectionShapes } from '../section/pick.ts';
import { drawView } from '../view/draw-view.ts';
import { ceilingSolids3d, shownCeilingBodies } from '../solids-3d/ceiling-solids.ts';
import { CEILING_LAYER_ID } from '../style/presets/ceiling-layer.ts';
import { ceilingEdgeLines } from './pick.ts';
import { ceilingArea, solvedCeilings } from './solve.ts';
import { ceilingSummary } from './summary.ts';
import { fixture } from '../testing/fixture.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P1';

describe(`${P}: rovný podhled`, () => {
  it(`${P}: místnost 7,2 × 5,0 m dostane podhled 36,00 m² ve výšce +2,650; jeden krok Zpět ho odebere`, () => {
    const { f, add, ceiling } = flat();
    const before = f.model;
    const id = add({ clearHeight: 2650 });
    const s = ceilingSummary(f.model, ceiling(id));
    expect([s.level, s.clearHeight, s.drop, s.bound]).toEqual(['+2,650', 2650, 150, true]);
    expect(s.area / 1e6).toBeCloseTo(36, 6);
    expect(f.model.ceilings[id]).toMatchObject({ ifcClass: 'IfcCovering', category: 'ceiling' });
    expect(f.model.ceilingTypes[f.model.ceilings[id]!.typeId]?.mark).toBe('PO1');
    f.editor.undo();
    expect(f.model.ceilings).toEqual({});
    expect(f.model.ceilingTypes).toEqual({});
    expect(f.model).toBe(before);
  });

  it(`${P}: 150 mm pod stropem 2 800 dá stejný výsledek; strop výš o 100 = podhled na 2 750`, () => {
    const { f, add, ceiling, raiseSlab } = flat();
    const id = add({ drop: 150 });
    expect(ceiling(id).bottom).toBe(2650);
    raiseSlab(100);
    expect(ceiling(id).bottom).toBe(2750);
    // Zadaná světlá výška při stejné změně stojí.
    f.run('ceiling.update', { ceilingIds: [id], clearHeight: 2650 });
    raiseSlab(-100);
    expect(ceiling(id).bottom).toBe(2650);
  });

  it(`${P}: posun stěny o 500 mm změní plochu, vypnutá vazba ne; vazba jde vrátit`, () => {
    const { f, walls, add, ceiling } = flat();
    const id = add();
    f.run('wall.move', { wallIds: [walls[2]], vector: vec(500, 0) });
    expect(ceilingArea(ceiling(id)) / 1e6).toBeCloseTo(38.5, 6);
    f.run('ceiling.setOutline', { ceilingId: id, bound: false });
    f.run('wall.move', { wallIds: [walls[2]], vector: vec(-500, 0) });
    expect(ceilingArea(ceiling(id)) / 1e6).toBeCloseTo(38.5, 6);
    f.run('ceiling.setOutline', { ceilingId: id, bound: true });
    expect(ceilingArea(ceiling(id)) / 1e6).toBeCloseTo(36, 6);
  });

  it(`${P}: vlastní obrys má svou plochu a výšku bere z místnosti, ve které leží`, () => {
    const { add, ceiling, roomId } = flat();
    const s = ceiling(add({ points: box(0, 0, 3000, 5000), drop: 300 }));
    expect([s.bottom, s.room?.id]).toEqual([2500, roomId]);
    expect(ceilingArea(s) / 1e6).toBeCloseTo(15, 6);
  });

  it(`${P}: v řezu a ve 3D je deska 12,5 mm v dané výšce`, () => {
    const { f, add } = flat();
    const id = add({ clearHeight: 2650 });
    const [sid] = f.run('section.create', { start: vec(-1000, 2500), end: vec(8200, 2500) });
    f.run('section.update', { sectionId: sid, styleId: f.style('Projekt') });
    const section = f.model.sections[sid as string]!;
    const row = sectionContent(f.model, section).cut.find((c) => c.elementId === id);
    expect(row).toMatchObject({ category: 'ceiling', bottom: 2650, top: 2663 });
    expect(row!.u1 - row!.u0).toBe(7200);
    const prims = drawSection(f.model, section.id).primitives.filter((p) => p.source?.elementId === id);
    const roles = new Set(prims.map((p) => p.source?.role));
    expect([...roles]).toEqual(expect.arrayContaining(['profil roštu podhledu', 'závěs podhledu']));
    expect(prims.some((p) => p.kind === 'text' && p.text === '+2,650')).toBe(true);
    expect(sectionShapes(f.model, section).some((x) => x.id === id && x.depth === -1)).toBe(true);
    const view = f.model.views[f.viewId]!;
    const [solid, ...more] = shownCeilingBodies(f.model, view).flatMap((x) => ceilingSolids3d(f.model, x));
    expect(more).toEqual([]);
    expect(solid!.slabs.map((x) => [x.z0, x.z1])).toEqual([[2650, 2662.5]]);
  });

  it(`${P}: závěsy a rošt jsou jen ve střední a vysoké podrobnosti, závěs končí na stropě`, () => {
    const { f, add } = flat();
    const id = add({ clearHeight: 2650 });
    const [sid] = f.run('section.create', { start: vec(-1000, 2500), end: vec(8200, 2500) });
    const rods = () =>
      drawSection(f.model, sid as string).primitives.filter(
        (p) => p.source?.elementId === id && p.source.role === 'závěs podhledu',
      );
    expect(rods()).toEqual([]);
    f.run('section.update', { sectionId: sid, styleId: f.style('Projekt') });
    expect(rods()).toHaveLength(8);
    for (const r of rods())
      expect(r.kind === 'line' && Math.max(...r.points.map((p) => p.y))).toBeCloseTo(2800, 6);
  });

  it(`${P}: podhled přes celou místnost v půdorysu nic nekreslí, vlastní obrys jen volný okraj čárkovaně`, () => {
    const { f, add } = flat();
    const lines = (id: string) =>
      drawView(f.model, f.viewId).primitives.filter((p) => p.source?.elementId === id);
    expect(lines(add())).toEqual([]);
    const own = add({ points: box(0, 0, 3000, 5000), drop: 300 });
    expect(ceilingEdgeLines(f.model, own)).toHaveLength(1);
    const [edge] = lines(own);
    expect(edge?.kind === 'line' && edge.points.map((p) => p.x)).toEqual([3000, 3000]);
    expect(edge?.kind === 'line' && edge.stroke.lineType).toBe('dashed');
  });

  it(`${P}: smazaná místnost nechá podhled na místě s vlastním obrysem a řekne to`, () => {
    const { f, add, roomId, ceiling } = flat();
    const id = add();
    const r = f.editor.execute('selection.delete', { roomIds: [roomId] });
    expect(r.ok && r.notes?.join(' ')).toContain('místnost zmizela');
    expect(f.model.ceilings[id]?.outline.kind).toBe('own');
    expect(ceilingArea(ceiling(id)) / 1e6).toBeCloseTo(36, 6);
  });

  it(`${P}: vrstva Podhledy přijde s prvním podhledem, projekt bez podhledu se nemění`, () => {
    const { f, add } = flat();
    expect(f.model.display.layers[CEILING_LAYER_ID]).toBeUndefined();
    add();
    expect(f.model.display.layers[CEILING_LAYER_ID]?.name).toBe('Podhledy');
  });

  it(`${P}: výška mimo meze, druhý podhled v místnosti a obojí zadání se odmítnou s důvodem`, () => {
    const { f, add, roomId } = flat();
    const why = (p: Record<string, unknown>) => {
      const r = f.editor.execute('ceiling.create', { roomId, ...p });
      return r.ok ? '' : r.error.message;
    };
    expect(why({ clearHeight: 1900 })).toBe('Hodnota jde od 2 000 do 2 770 mm');
    expect(why({ clearHeight: 2780 })).toBe('Hodnota jde od 2 000 do 2 770 mm');
    expect(why({ drop: 900 })).toBe('Hodnota jde od 30 do 800 mm');
    expect(why({ drop: 100, clearHeight: 2500 })).toContain('ne obojí');
    add();
    expect(why({})).toContain('už podhled má');
  });

  it(`${P}: kopie místnosti s podhledem má vlastní podhled v kopii, samotná kopie podhledu vlastní obrys`, () => {
    const { f, walls, roomId, add, ceiling } = flat();
    const id = add({ clearHeight: 2650 });
    f.run('selection.copy', {
      wallIds: walls,
      roomIds: [roomId],
      ceilingIds: [id],
      vector: { x: 20000, y: 0, z: 0 },
    });
    const copy = Object.values(f.model.ceilings).find((c) => c.id !== id)!;
    expect(copy.outline.kind === 'room' && copy.outline.roomId).not.toBe(roomId);
    expect(copy.outline.kind).toBe('room');
    expect(ceilingArea(ceiling(copy.id)) / 1e6).toBeCloseTo(36, 6);
    f.run('selection.move', { ceilingIds: [id], vector: { x: 0, y: 0, z: -100 } });
    expect(ceiling(id).bottom).toBe(2550);
  });

  it(`${P}: typ jde upravit, zkopírovat pro jeden podhled a smazat s náhradou`, () => {
    const { f, add } = flat();
    const id = add();
    const typeId = f.model.ceilings[id]!.typeId;
    f.run('ceilingType.update', { typeId, grid: { hanger: 'nonius' }, finish: 'Q4' });
    expect(f.model.ceilingTypes[typeId]).toMatchObject({
      finish: 'Q4',
      grid: { kind: 'single', hanger: 'nonius', spacing: 500 },
    });
    const [copy] = f.run('ceilingType.duplicate', { typeId, ceilingIds: [id] });
    expect(f.model.ceilings[id]?.typeId).toBe(copy);
    expect(f.model.ceilingTypes[copy as string]?.mark).toBe('PO8');
    expect(f.editor.execute('ceilingType.delete', { typeId: copy }).ok).toBe(false);
    f.run('ceilingType.delete', { typeId: copy, replacementId: typeId });
    expect(f.model.ceilings[id]?.typeId).toBe(typeId);
  });

  it(`${P}: do jiného projektu jde podhled sám s vlastním obrysem, s místností drží její obrys`, () => {
    const { f, add, roomId, walls } = flat();
    const id = add({ clearHeight: 2650 });
    const paste = (selection: readonly string[]) => {
      const to = fixture();
      const r = f.editor.query('clipboard.pack', { ids: selection });
      if (!r.ok) throw new Error(r.error.message);
      to.run('clipboard.paste', { package: r.data, storeyId: to.storeyId });
      const [c] = solvedCeilings(to.model);
      return [
        c?.ceiling.outline.kind,
        c && ceilingArea(c) / 1e6,
        c?.type.mark,
        c && ceilingSummary(to.model, c).clearHeight,
      ];
    };
    expect(paste([id])).toEqual(['own', expect.closeTo(36, 6), 'PO1', 2650]);
    expect(paste([id, roomId, ...walls])).toEqual(['room', expect.closeTo(36, 6), 'PO1', 2650]);
  });

  it(`${P}: kontrola hlásí nízko, okno pod podhledem a málo místa na rošt`, () => {
    const { f, walls, add, ceiling } = flat();
    f.run('opening.create', { wallId: walls[0], offset: 1500, width: 1500, height: 1550, sill: 900 });
    const id = add({ clearHeight: 2400 });
    const kinds = () => ceilingSummary(f.model, ceiling(id)).issues.map((i) => `${i.title}: ${i.message}`);
    expect(kinds()).toEqual([
      'Nízko: Pod 2 500 mm je 100 % místnosti, dovolená je polovina.',
      'Okno: Podhled u okna je níž než nadpraží (2 450 mm). Dejte sem záclonový kaslík nebo podhled zvedněte.',
    ]);
    f.run('ceiling.update', { ceilingIds: [id], clearHeight: 2100 });
    expect(kinds()[0]).toBe('Nízko: Nejnižší místo má 2 100 mm. V obytné místnosti je mez 2 200 mm.');
    f.run('ceiling.update', { ceilingIds: [id], drop: 40 });
    expect(kinds()).toEqual(['Rošt: Pod stropem zbývá 40 mm, rošt s deskou potřebuje aspoň 45 mm.']);
  });
});
