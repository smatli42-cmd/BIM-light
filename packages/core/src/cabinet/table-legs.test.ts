// Nohy a luby stolu (připomínka uživatele 2026-12-26: „Jak se přidávají nohy ke stolu? … nejdou nijak upravovat“):
// odsazení od konců a boků zvlášť, jedna noha jinak, přidat a smazat, změna rozměrů, vrátit automatickou.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { mirroredCabinet } from './mirror.ts';
import { rebuildTable } from './table-build.ts';
import type { Cabinet } from './types.ts';

const P = 'nohy stolu';

function table(more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 1600, depth: 800, height: 750 };
  const [id] = f.run('cabinet.createTable', { ...at, base: 'frame', ...more });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const part = (gen: string) => c().profileParts?.find((p) => p.gen === `table:${gen}`);
  const xy = (gen: string) => {
    const q = part(gen)?.path[0];
    return q && [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10];
  };
  const top = (gen: string) => part(gen)?.path.at(-1)?.z;
  const set = (gen: string, p: object) =>
    f.run('cabinet.setTableLeg', { cabinetId: id, partId: part(gen)?.id, ...p });
  const add = (x: number, y: number, p: object = {}) => {
    const [made] = f.run('cabinet.addTableLeg', { cabinetId: id, x, y, ...p });
    return c()
      .profileParts!.find((q) => q.id === made)!
      .gen!.slice('table:'.length);
  };
  const del = (gen: string) => f.run('cabinet.deleteProfilePart', { cabinetId: id, partId: part(gen)?.id });
  const resize = (p: object) => f.run('cabinet.setTable', { cabinetId: id, ...p });
  const profile = (gen: string) => f.model.profiles[part(gen)?.profileId ?? '']?.name;
  return { f, id: id as string, c, part, xy, top, set, add, del, resize, profile };
}

describe(`${P} 2 – nastavit`, () => {
  it(`${P} 2: odsazení od konců a od boků zvlášť, v setTable i u všech nohou; luby jdou s nohama`, () => {
    const t = table({ inset: 100, insetSide: 30 });
    expect([t.xy('leg:fl'), t.xy('leg:br')]).toEqual([
      [120, 50],
      [1480, 750],
    ]);
    t.set('leg:fl', { all: true, inset: 200 });
    expect(t.c().table).toMatchObject({ inset: 200, insetSide: 30 });
    expect(t.xy('leg:fr')).toEqual([1380, 50]);
    expect(t.part('rail:front')!.path.map((q) => q.x)).toEqual([240, 1360]);
    const old = table();
    old.set('leg:fl', { all: true, inset: 200 });
    expect(old.xy('leg:fl')).toEqual([220, 70]);
  });

  it(`${P} 2: profil všech nohou nechá luby, profil celé podnože změní i luby`, () => {
    const t = table();
    t.set('leg:fl', { all: true, template: 'tube-80x3' });
    expect([t.profile('leg:br'), t.profile('rail:front')]).toEqual(['Trubka ø 80 × 3', 'Jekl 40 × 40 × 2']);
    expect(t.xy('leg:fl')).toEqual([90, 90]);
    t.set('rail:left', { all: true, template: 'rhs-60x30' });
    expect([t.profile('leg:br'), t.profile('rail:back')]).toEqual(['Trubka ø 80 × 3', 'Jekl 60 × 30 × 2']);
    t.resize({ template: 'rhs-60x30' });
    expect([t.profile('leg:br'), t.profile('rail:front')]).toEqual(['Jekl 60 × 30 × 2', 'Jekl 60 × 30 × 2']);
  });

  it(`${P} 2: jen tahle – profil, otočení, materiál a poloha; přežije změnu stolu a jde vrátit`, () => {
    const t = table({ template: 'rhs-60x30' });
    const steel = Object.keys(t.f.model.materials)[0]!;
    t.set('leg:fl', { roll: 90, inset: 150, materialId: steel });
    t.set('leg:br', { template: 'round-25' });
    // Otočený 60 × 30 má na šířku 30.
    expect(t.xy('leg:fl')).toEqual([165, 80]);
    expect(t.part('leg:fl')).toMatchObject({ roll: 90, materialId: steel });
    expect(t.part('leg:fl')!.locked).toBeUndefined();
    expect(t.part('leg:fr')!.roll).toBeUndefined();
    t.resize({ width: 2000, height: 720 });
    expect(t.xy('leg:fl')).toEqual([165, 80]);
    expect(t.part('leg:fl')).toMatchObject({ roll: 90, materialId: steel });
    expect(t.profile('leg:br')).toBe('Kruh ø 25');
    t.set('leg:fl', { auto: true });
    expect([t.xy('leg:fl'), t.part('leg:fl')!.roll, t.part('leg:fl')!.materialId]).toEqual([
      [80, 65],
      undefined,
      undefined,
    ]);
    expect(t.profile('leg:br')).toBe('Kruh ø 25');
    t.set('leg:fl', { auto: true, all: true });
    expect(t.c().table?.bars).toBeUndefined();
  });

  it(`${P} 2: vrátit automatickou odemkne nohu upravenou přes setProfilePart`, () => {
    const t = table();
    const leg = t.part('leg:fl')!;
    const path = leg.path.map((q) => ({ ...q, x: q.x + 30 }));
    t.f.run('cabinet.setProfilePart', { cabinetId: t.id, partId: leg.id, path });
    expect(t.part('leg:fl')).toMatchObject({ locked: true });
    t.set('leg:fl', { auto: true });
    expect(t.part('leg:fl')!.locked).toBeUndefined();
    expect(t.xy('leg:fl')).toEqual([70, 70]);
    expect(t.part('leg:fl')!.id).toBe(leg.id);
  });

  it(`${P} 2: ručně upravená (zamčená) noha drží i při úpravě všech; odemknout nechá její vlastní natočení`, () => {
    const t = table({ base: 'legs' });
    t.set('leg:fl', { roll: 45 });
    const partId = t.part('leg:fl')!.id;
    const path = {
      path: [
        { x: 300, y: 300, z: 0 },
        { x: 300, y: 300, z: 725 },
      ],
    };
    t.f.run('cabinet.setProfilePart', { cabinetId: t.id, partId, ...path });
    t.set('leg:br', { all: true, inset: 200, materialId: null });
    expect([t.xy('leg:fl'), t.xy('leg:fr')]).toEqual([
      [300, 300],
      [1380, 70],
    ]);
    expect(t.part('leg:fl')!.locked).toBe(true);
    expect(() => t.set('leg:fl', { x: 400 })).toThrow('zamčený');
    t.f.run('cabinet.setProfilePart', { cabinetId: t.id, partId, locked: false });
    expect(t.part('leg:fl')).toMatchObject({ roll: 45 });
    expect(t.xy('leg:fl')![0]).toBeLessThan(300);
  });

  it(`${P} 3: poloha osy – jedna noha sama, se všemi souměrně; lub vede k posunuté noze`, () => {
    const t = table();
    t.set('leg:fl', { x: 200, y: 100 });
    expect([t.xy('leg:fl'), t.xy('leg:fr')]).toEqual([
      [200, 100],
      [1530, 70],
    ]);
    const rail = t.part('rail:front')!.path;
    expect(rail[0]!.x).toBeCloseTo(220, 0);
    expect(rail[0]!.y).toBeGreaterThan(rail[1]!.y);
    t.set('leg:br', { x: 1450, y: 700, all: true });
    expect([t.xy('leg:fl'), t.xy('leg:fr'), t.xy('leg:bl')]).toEqual([
      [150, 100],
      [1450, 100],
      [150, 700],
    ]);
    expect(() => t.set('leg:fl', { x: -50 })).toThrow(/pod deskou/);
  });

  it(`${P} 3: kulatá deska – se všemi se mění jedno odsazení od kraje`, () => {
    const t = table({ shape: 'round', width: 1200, base: 'legs' });
    t.set('leg:fl', { x: 300, y: 300, all: true });
    expect([t.xy('leg:fl'), t.xy('leg:br')]).toEqual([
      [300, 300],
      [900, 900],
    ]);
    t.set('leg:fl', { inset: 100, all: true });
    expect(t.c().table).toMatchObject({ inset: 100 });
  });
});

describe(`${P} 4 – přidat a smazat`, () => {
  it(`${P} 2: kulatá deska odsazení od boků odmítne`, () => {
    const t = table({ shape: 'round', width: 1000, base: 'legs' });
    expect(() => t.set('leg:fl', { all: true, insetSide: 40 })).toThrow('jen jedno odsazení');
  });

  it(`${P} 4: střední pár a pátá uprostřed vydrží změnu rozměrů; pod lubem je noha kratší`, () => {
    const t = table({ width: 2400 });
    const front = t.add(1200, 70);
    const five = t.add(1200, 400);
    const own = t.add(500, 400);
    expect(t.top(front)).toBe(725 - 40);
    expect(t.top(five)).toBe(725);
    t.resize({ width: 3000, depth: 1000 });
    expect([t.xy(front), t.xy(five), t.xy(own)]).toEqual([
      [1500, 70],
      [1500, 500],
      [500, 500],
    ]);
    // Se všemi jde přidaná noha po svém: na vlastním místě sama, v řadě s ostatními.
    t.set(own, { x: 600, all: true });
    expect([t.xy(own), t.xy('leg:fl')]).toEqual([
      [600, 500],
      [70, 70],
    ]);
    t.set(own, { x: 500 });
    t.set(front, { x: 1400, y: 90, all: true });
    expect([t.xy(front), t.xy('leg:fl'), t.xy('leg:br')]).toEqual([
      [1400, 90],
      [70, 90],
      [2930, 910],
    ]);
    t.set(front, { x: 1500 });
    t.set(front, { all: true, insetSide: 100 });
    expect(t.xy(front)).toEqual([1500, 120]);
    expect(() => t.add(1500, 500)).toThrow(/noha stojí/);
    expect(() => t.add(4000, 500)).toThrow(/pod deskou/);
  });

  it(`${P} 4: smazaná přidaná noha se nevrátí, smazaná rohová jde přidat zpět na totéž místo`, () => {
    const t = table({ base: 'legs' });
    const mid = t.add(800, 400);
    t.del(mid);
    t.del('leg:br');
    t.resize({ width: 1800 });
    expect(t.c().profileParts).toHaveLength(3);
    expect(t.c().table?.bars).toBeUndefined();
    expect(t.add(1728, 732)).toBe('leg:br');
    expect(t.xy('leg:br')).toEqual([1730, 730]);
    t.del('leg:br');
    t.f.run('cabinet.restoreBoards', { cabinetId: t.id });
    expect(t.part('leg:br')).toBeDefined();
  });

  it(`${P} 4: lub uprostřed příčně i podélně, smazaný obvodový se vrátí klikem na jeho místo`, () => {
    const t = table();
    const across = t.add(800, 400, { kind: 'rail' });
    expect(t.part(across)!.path.map((q) => [q.x, q.y])).toEqual([
      [800, 90],
      [800, 710],
    ]);
    const along = t.add(800, 300, { kind: 'rail', across: false });
    expect(t.part(along)!.path.map((q) => [q.x, q.y])).toEqual([
      [90, 300],
      [1510, 300],
    ]);
    t.resize({ width: 2000 });
    expect(t.part(across)!.path[0]!.x).toBe(1000);
    expect(() => t.add(1000, 200, { kind: 'rail' })).toThrow(/lub je/);
    t.del('rail:left');
    expect(t.add(75, 400, { kind: 'rail' })).toBe('rail:left');
    const legs = table({ base: 'legs' });
    expect(legs.add(800, 75, { kind: 'rail' })).toBe('rail:front');
    legs.del('rail:front');
    expect(legs.c().profileParts).toHaveLength(4);
    expect(legs.c().removed ?? []).toEqual([]);
  });

  it(`${P} 4: u obvodu vznikne lub ve směru, který chci; smazaný jde vrátit i u podnože jen s nohami`, () => {
    const t = table({ base: 'legs' });
    expect(t.add(800, 70, { kind: 'rail', across: true })).toMatch(/^rail:a/);
    expect(t.add(800, 70, { kind: 'rail', across: false })).toBe('rail:front');
    const u = table();
    u.del('rail:front');
    u.resize({ base: 'legs' });
    expect(u.add(800, 70, { kind: 'rail', across: false })).toBe('rail:front');
    expect(u.part('rail:front')).toBeDefined();
  });

  it(`${P} 4: jiný druh podnože přidané nohy zahodí, centrální noha a vlastní podnož je nepřijmou`, () => {
    const t = table();
    t.add(800, 400);
    t.resize({ base: 'legs' });
    expect(t.c().profileParts).toHaveLength(5);
    t.resize({ base: 'pedestal' });
    expect(() => t.add(800, 200)).toThrow(/Rám|nohy/);
    t.resize({ base: 'legs' });
    expect(t.c().profileParts).toHaveLength(4);
  });

  it(`${P} 4: zrcadlený stůl je zrcadlo i po přestavbě`, () => {
    const t = table({ width: 2400, template: 'rhs-60x30' });
    t.add(700, 400);
    t.add(500, 400, { kind: 'rail' });
    t.set('leg:fl', { inset: 200, roll: 30 });
    const m = mirroredCabinet(t.c());
    const built = rebuildTable(t.f.model, m, m.table!);
    const flat = (c: Cabinet) =>
      Object.fromEntries(
        c.profileParts!.map((p) => [p.gen, [p.roll, p.path.map((q) => [q.x, q.y, q.z].map(Math.round))]]),
      );
    expect(flat(built)).toEqual(flat(m));
    expect(m.profileParts!.find((p) => p.gen === 'table:leg:fr')!.path[0]!.x).toBe(
      2400 - t.xy('leg:fl')![0]!,
    );
  });
});
