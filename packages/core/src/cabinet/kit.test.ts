// Lavice, recepční pult, volná deska a police na konzolích jako nový kus (kontrola-menu 5, maketa-menu-nabytku 6):
// vložení jedním příkazem s rozměry, úprava po vložení, čalounění, dotaz cabinet.kit, náhled a nabídka.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { cabinetKitQuery } from '../queries/cabinet-kit.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetClashes } from './clash.ts';
import { cabinetBox } from './frame.ts';
import { kitState } from './kit-state.ts';
import { mirroredCabinet } from './mirror.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import { cabinetTemplate, cabinetTemplatePreview } from './templates.ts';
import type { Cabinet } from './types.ts';

const P = 'kontrola-menu 5 / lavice, pult a volná deska';

function make(template: string, more: object = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.createFromTemplate', {
    ...{ template, storeyId: f.storeyId, point: vec(0, 0) },
    ...more,
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const gen = (g: string) => c().boards.find((b) => b.gen === g);
  const set = (p: object) => f.run('cabinet.setKit', { cabinetId: cid, ...p });
  const state = () => kitState(f.model, c());
  return { f, cid, c, gen, set, state };
}

const topOf = (f: ReturnType<typeof make>, test: (id: string) => boolean) =>
  Math.max(
    ...cabinetSolids(f.f.model, f.c())
      .filter((s) => test(s.boardId))
      .flatMap((s) => s.faces.flat().map((p) => p.z)),
  );

describe(`${P} – lavice`, () => {
  it(`${P}: výchozí lavice 1600 × 500, sed 450 i s pěnou, opěrák do 900, čalouněný sedák i opěrák`, () => {
    const t = make('bench');
    expect(t.state()).toEqual({
      ...{ kind: 'bench', width: 1600, depth: 500, seatHeight: 450 },
      ...{ backHeight: 900, backrest: true, storage: 'open' },
    });
    const soft = t.c().fittings!.filter((f) => f.kind === 'upholstery');
    expect(soft.map((f) => f.host)).toEqual([t.gen('kit:seat')!.id, t.gen('kit:backrest')!.id]);
    expect(Math.round(topOf(t, (id) => id.startsWith(`fit:${soft[0]!.id}`)))).toBe(450);
    // Pole nejvýš 900 mm: jedna příčka.
    expect(t.c().boards.filter((b) => b.gen?.startsWith('bar:'))).toHaveLength(1);
    expect(t.c().name).toBe('Lavice');
    expect(cabinetClashes(t.f.model)).toEqual([]);
    expect(cabinetParts(t.f.model, t.c()).map((r) => r.name)).toEqual(
      expect.arrayContaining(['sedák', 'opěrák']),
    );
  });

  it(`${P}: šířka, hloubka, výška sedu, bez opěráku a zásuvky hned při vložení – jeden krok Zpět`, () => {
    const t = make('bench', {
      width: 1200,
      depth: 420,
      seatHeight: 480,
      backrest: false,
      storage: 'drawers',
    });
    expect(t.state()).toMatchObject({ width: 1200, depth: 420, seatHeight: 480, backHeight: null });
    expect(t.state()).toMatchObject({ backrest: false, storage: 'drawers' });
    expect(t.c().boards.filter((b) => b.role === 'drawerFront')).toHaveLength(2);
    expect(t.gen('kit:seat')).toMatchObject({ length: 1200, width: 420 });
    expect(t.c().fittings).toHaveLength(1);
    t.f.editor.undo();
    expect(Object.keys(t.f.model.cabinets)).toHaveLength(0);
  });

  it(`${P}: úprava po vložení – šířka přidá pole, opěrák jde vypnout a vrátit, sed drží pěnu`, () => {
    const t = make('bench');
    const seat = t.gen('kit:seat')!.id;
    t.set({ width: 2000 });
    expect(t.c().boards.filter((b) => b.gen?.startsWith('bar:'))).toHaveLength(2);
    expect(t.gen('kit:seat')).toMatchObject({ id: seat, length: 2000 });
    t.set({ backrest: false });
    expect(t.gen('kit:backrest')).toBeUndefined();
    expect(t.gen('kit:seat')!.width).toBe(500);
    expect(t.c().fittings).toHaveLength(1);
    t.set({ backrest: true, seatHeight: 430 });
    expect(t.state()).toMatchObject({ seatHeight: 430, backHeight: 880, backrest: true });
    expect(t.c().fittings).toHaveLength(2);
    expect(() => t.set({ seatHeight: 700, height: 720 })).toThrow(/opěrák/);
    expect(() => t.set({ workHeight: 750 })).toThrow(/jen recepční pult/);
  });

  it(`${P}: změna korpusu běžným příkazem vezme sedák s sebou, upravený opěrák se zkrátí o stejný kus, jiná šablona díly odstraní`, () => {
    const t = make('bench');
    t.f.run('cabinet.setBoard', { cabinetId: t.cid, boardId: t.gen('kit:backrest')!.id, width: 300 });
    t.f.run('cabinet.setCorpus', { cabinetId: t.cid, width: 1000 });
    expect(t.gen('kit:seat')!.length).toBe(1000);
    expect(t.gen('kit:backrest')).toMatchObject({ length: 1000, width: 300, locked: true });
    t.f.run('cabinet.fromTemplate', { cabinetId: t.cid, template: 'chest' });
    expect(t.c().boards.some((b) => b.gen?.startsWith('kit:'))).toBe(false);
  });

  it(`${P}: u stěny stojí zády na líci`, () => {
    const f = fixture();
    const at0 = { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), points: [vec(0, 0), vec(4000, 0)] };
    const [wallId] = f.run('wall.chain', at0);
    const at = { template: 'bench', wallId, point: vec(2000, -500) };
    const [a] = f.run('cabinet.createFromTemplate', at);
    const [b] = f.run('cabinet.createFromTemplate', { ...at, template: 'counter', point: vec(2000, 900) });
    expect(cabinetClashes(f.model).filter((x) => x.kind === 'furnitureWall')).toEqual([]);
    expect([a, b].every(Boolean)).toBe(true);
  });
});

describe(`${P} – recepční pult`, () => {
  it(`${P}: pracovní výška 750, zvýšená deska 1100, čelní deska a místo na nohy`, () => {
    const t = make('counter');
    expect(t.state()).toEqual({
      ...{ kind: 'counter', width: 1800, depth: 700, workHeight: 750, ledgeHeight: 1100, ledgeDepth: 300 },
    });
    expect(cabinetBox(t.c()).dz).toBe(1100);
    expect(t.gen('kit:front')).toMatchObject({ y: 700, z: 0, length: 1800, width: 1075 });
    // Vedle zásuvek je do podlahy volno: žádný vodorovný dílec pod lištami.
    const right = t.c().boards.filter((b) => b.orientation === 'flat' && b.z < 600 && b.x + b.length > 600);
    expect(right).toEqual([]);
    expect(t.gen('kit:bottom:0')).toMatchObject({ x: 18, z: 60 });
    expect(t.c().boards.filter((b) => b.role === 'drawerFront')).toHaveLength(3);
  });

  it(`${P}: zvýšená deska leží stejně jako z cabinet.addLedge na pracovní desce`, () => {
    const t = make('counter');
    const { x, y, z, length, width, thickness } = t.gen('kit:ledge')!;
    t.f.run('cabinet.addLedge', {
      cabinetId: t.cid,
      follow: { boardId: t.gen('kit:worktop')!.id, from: 2, to: 2 },
      overhang: 50 + t.gen('kit:front')!.thickness,
    });
    const own = t.c().boards.at(-1)!;
    expect({ x: own.x, y: own.y, z: own.z }).toEqual({ x, y, z });
    expect([own.length, own.width, own.thickness, own.role]).toEqual([length, width, thickness, 'cover']);
  });

  it(`${P}: úprava výšek a šířky, moc nízká zvýšená deska a úzký pult se odmítnou`, () => {
    const t = make('counter', { width: 2400, workHeight: 740, ledgeHeight: 1150 });
    expect(t.state()).toMatchObject({ width: 2400, workHeight: 740, ledgeHeight: 1150 });
    t.set({ workHeight: 760 });
    expect(t.state()).toMatchObject({ workHeight: 760, ledgeHeight: 1150 });
    expect(() => t.set({ ledgeHeight: 800 })).toThrow(/zvýšená deska/);
    expect(() => t.set({ width: 800 })).toThrow(/aspoň 1000/);
    expect(() => t.set({ seatHeight: 450 })).toThrow(/jen lavice/);
  });

  it(`${P}: zrcadlení přesune skříňku na druhou stranu i s dnem`, () => {
    const t = make('counter');
    const c = mirroredCabinet(t.c());
    const floor = c.boards.find((b) => b.gen === 'kit:bottom:0')!;
    expect(floor.x + floor.length).toBe(1782);
  });
});

describe(`${P} – deska a police z dílců`, () => {
  it(`${P}: volná deska na podpěrách s rozměry – podpěry drží odsazení od konců`, () => {
    const t = make('top-supports', { width: 2000, depth: 800, height: 740 });
    expect(cabinetBox(t.c())).toMatchObject({ dx: 2000, dy: 800, dz: 740 });
    const by = (n: string) => t.c().boards.find((b) => b.name === n)!;
    expect(by('deska')).toMatchObject({ length: 2000, width: 800, thickness: 25, z: 715 });
    expect(by('podpěra levá')).toMatchObject({ x: 100, length: 700, width: 715 });
    expect(by('podpěra pravá')).toMatchObject({ x: 1864, thickness: 36 });
    expect(by('výztuha').length).toBe(1728);
    expect(t.state()).toEqual({ kind: 'parts', width: 2000, depth: 800, height: 740 });
  });

  it(`${P}: police na konzolích v dané výšce, delší police přidá konzoli, tloušťka zůstane`, () => {
    const t = make('shelf-wall', { width: 1400, depth: 300, elevation: 1300 });
    expect(t.c().elevation).toBe(1300);
    expect(t.c().boards[0]).toMatchObject({ length: 1400, width: 300, thickness: 18 });
    expect(cabinetSolids(t.f.model, t.c()).filter((s) => s.boardId.startsWith('fit:'))).toHaveLength(6);
    t.set({ width: 700 });
    expect(t.c().boards[0]!.length).toBe(700);
  });

  it(`${P}: dotaz cabinet.kit a náhled v nabídce`, () => {
    const t = make('counter', { mark: 'P1' });
    expect(cabinetKitQuery.run(t.f.model, {})).toMatchObject([
      { id: t.cid, mark: 'P1', kind: 'counter', workHeight: 750 },
    ]);
    const pv = cabinetTemplatePreview(cabinetTemplate('bench')!);
    expect(Math.max(...pv.bars.map((b) => b.z1))).toBe(900);
  });
});

describe(`${P} – smazané, zamčené a zrcadlené díly`, () => {
  const drop = (t: ReturnType<typeof make>, gen: string) =>
    t.f.run('cabinet.deleteBoards', { cabinetId: t.cid, boardIds: [t.gen(gen)!.id] });
  const kits = (c: Cabinet) => c.boards.flatMap((b) => (b.gen?.startsWith('kit:') ? [b.gen] : [])).sort();

  it(`${P}: smazaná deska nebo sedák nevezme při přestavbě ostatní díly, Obnovit je vrátí a pult zůstane otevřený`, () => {
    const t = make('counter');
    const all = kits(t.c());
    drop(t, 'kit:ledge');
    t.f.run('cabinet.setCorpus', { cabinetId: t.cid, width: 2000 });
    expect(kits(t.c())).toEqual(all.filter((g) => g !== 'kit:ledge'));
    expect(t.gen('kit:front')).toMatchObject({ length: 2000, width: 1075 });
    t.f.run('cabinet.restoreBoards', { cabinetId: t.cid });
    expect(kits(t.c())).toEqual(all);
    expect(t.gen('bottom')).toBeUndefined();
    const b = make('bench');
    drop(b, 'kit:seat');
    b.f.run('cabinet.setCorpus', { cabinetId: b.cid, width: 1500 });
    expect(b.gen('kit:backrest')!.length).toBe(1500);
    drop(b, 'kit:backrest');
    const c = make('bench');
    drop(c, 'kit:backrest');
    c.f.run('cabinet.restoreBoards', { cabinetId: c.cid });
    expect(kits(c.c())).toEqual(['kit:backrest', 'kit:seat']);
  });

  it(`${P}: zrcadlený pult drží id, zamčené a smazané díly na správné straně`, () => {
    const t = make('counter');
    t.f.run('cabinet.setBoard', { cabinetId: t.cid, boardId: t.gen('kit:ledge-l')!.id, length: 150 });
    t.f.run('cabinet.setBoard', {
      cabinetId: t.cid,
      boardId: t.gen('kit:bottom:0')!.id,
      name: 'dno skříňky',
    });
    drop(t, 'kit:plinth:0');
    const m = mirroredCabinet(t.c());
    const by = (g: string) => m.boards.filter((b) => b.gen === g);
    expect(by('kit:ledge-r')).toMatchObject([
      { x: 1782, length: 150, locked: true, name: 'bok nástavby pravý' },
    ]);
    expect(by('kit:ledge-l')).toMatchObject([{ x: 0 }]);
    expect(by('kit:bottom:0')).toMatchObject([{ id: t.gen('kit:bottom:0')!.id, name: 'dno skříňky' }]);
    expect(by('kit:plinth:0')).toEqual([]);
    expect(by('kit:foot:0:l')).toHaveLength(1);
  });

  it(`${P}: smazaná pěna se úpravou nevrátí a sed drží výšku; zásuvky zůstanou, jak jsou nastavené`, () => {
    const t = make('bench', { storage: 'drawers' });
    const seat = t.c().fittings!.find((f) => f.host === t.gen('kit:seat')!.id)!;
    t.f.run('cabinet.removeFitting', { cabinetId: t.cid, fittingIds: [seat.id] });
    t.set({ depth: 550 });
    expect(t.c().fittings).toHaveLength(1);
    t.set({ seatHeight: 450 });
    expect(t.state()).toMatchObject({ seatHeight: 450, backHeight: 900 });
    for (const path of [[0], [1]])
      t.f.run('cabinet.setSpace', { cabinetId: t.cid, path, front: 'drawers', drawers: 2 });
    t.set({ width: 2000 });
    expect(t.c().boards.filter((b) => b.role === 'drawerFront')).toHaveLength(6);
  });

  it(`${P}: zmenšení, při kterém by se dílce nevešly, se odmítne`, () => {
    for (const p of [{ width: 200 }, { depth: 50 }, { height: 100 }])
      expect(() => make('top-supports', p)).toThrow(/zmenšit nejde/);
  });
});

describe('revize 2026-12-29 / horní dolištování na pultu a lavici', () => {
  it('revize 2026-12-29: lišta nahoře stojí na pracovní desce (sedáku), i po další změně skříně', () => {
    for (const [template, gen] of [
      ['counter', 'kit:worktop'],
      ['bench', 'kit:seat'],
    ] as const) {
      const t = make(template);
      t.f.run('cabinet.setCorpus', { cabinetId: t.cid, fillers: { top: 60 } });
      const over = () => t.gen('filler-t')!.z - (t.gen(gen)!.z + t.gen(gen)!.thickness);
      expect(over()).toBe(0);
      t.f.run('cabinet.setCorpus', { cabinetId: t.cid, width: 1500 });
      expect([over(), t.gen('filler-t')!.width]).toEqual([0, 60]);
    }
  });
});
