// Čalounění dílce (docs/STAV-calouneni.md 2, 5–7, 9): strany desky, odsazení a pole, změna desky, kolize, výpis,
// otevřená dvířka, zrcadlení, schránka a Zpět po jednom kroku.
import { describe, expect, it } from 'vitest';
import { errors, pack, project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import { UPHOLSTERY_LIBRARY } from '../item-template/example-upholstery.ts';
import { placedMesh } from '../item/mesh-place.ts';
import { isClosedMesh, meshVolume } from '../mesh/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetClashes } from './clash.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import type { CabinetFitting } from './fittings.ts';
import { boardBox } from './frame.ts';
import { cabinetFittings } from './handles.ts';
import { openCabinetSolids } from './open.ts';
import { cabinetSolids } from './solids.ts';
import type { Board, Cabinet } from './types.ts';
import { sidesOf } from './upholstery-side.ts';

const P = 'STAV-calouneni';
type F = ReturnType<typeof fixture>;
const err = (f: F, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};

/** Skříň 800 × 700 × 400 s dvířky. */
function box(extra: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.create', { ...at, width: 800, height: 700, depth: 400, doors: 1, ...extra });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const board = (ok: (b: Board) => boolean) => c().boards.find(ok) as Board;
  const add = (b: Board, p: object = {}) =>
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'upholstery', host: b.id, ...p });
  const last = () => c().fittings?.at(-1) as CabinetFitting;
  const set = (p: object) => f.run('cabinet.updateFitting', { cabinetId: id, fittingId: last().id, ...p });
  const parts = () => cabinetCustomParts(f.model, c());
  return { f, id: id as string, c, board, add, set, last, parts };
}
const top = (b: Board) => b.orientation === 'flat';
const door = (b: Board) => b.role === 'door';
const near = (a: object, b: object) => {
  for (const [k, v] of Object.entries(b)) expect(a[k as keyof typeof a], k).toBeCloseTo(v as number, 3);
};

describe('Čalounění dílce', () => {
  it(`${P} 2: druhé čalounění bez strany jde na volnou stranu desky, třetí je chyba s radou`, () => {
    const s = box();
    const b = s.board(top);
    s.add(b);
    expect(s.last().side).toBeUndefined();
    s.add(b);
    expect(s.last().side).toBe('bottom');
    const ids = { cabinetId: s.id, kind: 'upholstery', host: b.id };
    expect(err(s.f, 'cabinet.addFitting', ids)).toMatch(/už má čalounění z obou stran – zadej side/);
    s.add(b, { side: 'top', inset: { left: 400 } });
    expect(s.c().fittings).toHaveLength(3);
  });

  it(`${P} 2: na každé straně desky leží zadní rovinou na ploše a míří ven, síť je uzavřená`, () => {
    const s = box();
    for (const b of [s.board(top), s.board(door), s.board((x) => x.orientation === 'side')])
      for (const side of sidesOf(b)) {
        s.add(b, { side });
        const k = boardBox(b);
        const [p] = s.parts().slice(-1);
        const t = p!.shape.depth;
        const want = {
          top: { ...k, z: k.z + k.dz, dz: t },
          bottom: { ...k, z: k.z - t, dz: t },
          front: { ...k, y: k.y - t, dy: t },
          back: { ...k, y: k.y + k.dy, dy: t },
          left: { ...k, x: k.x - t, dx: t },
          right: { ...k, x: k.x + k.dx, dx: t },
        }[side];
        near(p!.box, want);
        const solids = cabinetSolids(s.f.model, s.c()).filter((x) => x.boardId === p!.id);
        const pts = solids.flatMap((x) => placedMesh(x.mesh!.local, x.mesh!.place).points);
        for (const m of solids.map((x) => placedMesh(x.mesh!.local, x.mesh!.place))) {
          expect(isClosedMesh(m), side).toBe(true);
          expect(meshVolume(m), side).toBeGreaterThan(0);
        }
        // Skříň je v počátku bez natočení, obálka těles v modelu má stejné rozměry jako obálka pole.
        const reach = (a: 'x' | 'y' | 'z') =>
          Math.max(...pts.map((q) => q[a])) - Math.min(...pts.map((q) => q[a]));
        expect([reach('x'), reach('y'), reach('z')].map(Math.round)).toEqual(
          [want.dx, want.dy, want.dz].map(Math.round),
        );
      }
  });

  it(`${P} 2: odsazení a pole se spárou; stejná pole sdílejí síť a změna desky je přizpůsobí`, () => {
    const s = box();
    s.add(s.board(door), { inset: { left: 20, right: 30, bottom: 40, top: 10 }, cols: 3, rows: 2, gap: 8 });
    const k = boardBox(s.board(door));
    const [w, h] = [(k.dx - 50 - 16) / 3, (k.dz - 50 - 8) / 2];
    expect(s.parts()).toHaveLength(6);
    near(s.parts()[0]!.box, { x: k.x + 20, z: k.z + 40, dx: w, dz: h });
    near(s.parts()[5]!.box, { x: k.x + 20 + 2 * (w + 8), z: k.z + 40 + h + 8, dx: w, dz: h });
    const locals = cabinetSolids(s.f.model, s.c()).flatMap((x) => (x.mesh ? [x.mesh.local] : []));
    expect(new Set(locals).size).toBe(locals.length / 6);
    s.f.run('cabinet.setCorpus', { cabinetId: s.id, width: 1100 });
    near(s.parts()[0]!.box, { dx: w + 100 });
    // Zpět po jednom kroku: šířka, pak čalounění.
    s.f.editor.undo();
    near(s.parts()[0]!.box, { dx: w });
    s.f.editor.undo();
    expect(s.parts()).toHaveLength(0);
  });

  it(`${P} 2: vzor, tloušťka, míry a potah jdou změnit; nový vzor si potah nechá, null vrátí výchozí`, () => {
    const s = box();
    s.add(s.board(door));
    const type = () => s.f.model.itemTypes[s.last().typeId!]!;
    expect(type().name).toBe('Hladké čalounění');
    const mat = (role: string) => s.f.model.materials[type().materials[role] ?? '']?.name;
    expect([mat('fabric'), mat('foam'), mat('board')]).toEqual([
      'Látka potahová',
      'Pěna PUR čalounická',
      'Překližka',
    ]);
    const [red] = s.f.run('material.create', {
      ...{ name: 'Červená látka', category: 'Ostatní', color: '#a03030', hatchId: 'hatch.bez-srafy' },
    });
    s.set({ part: { typeId: s.last().typeId, materials: { fabric: red } } });
    s.set({ part: { template: 'upholstery-diamonds' }, thickness: 80, params: { rozteč: 150 } });
    expect([type().name, mat('fabric'), mat('button')]).toEqual([
      'Kosočtverce s knoflíky',
      'Červená látka',
      'Červená látka',
    ]);
    expect(s.parts()[0]!.shape.depth).toBeCloseTo(80, 3);
    const buttons = () => cabinetFittings(s.c(), s.f.model).find((r) => r.kind === 'upholstery')!.buttons!;
    const dense = buttons();
    s.set({ params: { rozteč: null }, thickness: null });
    expect(buttons()).toBeLessThan(dense);
    expect(s.parts()[0]!.shape.depth).toBeCloseTo(60, 3);
    expect(s.last()).not.toHaveProperty('params');
    expect(s.last()).not.toHaveProperty('thickness');
  });

  it(`${P} 2: co na desku nejde, příkaz odmítne a řekne proč`, () => {
    const s = box();
    const b = s.board(door);
    const add = (p: object) =>
      err(s.f, 'cabinet.addFitting', { cabinetId: s.id, kind: 'upholstery', host: b.id, ...p });
    expect(add({ side: 'top' })).toMatch(/jde čalounit jen na straně front nebo back/);
    expect(add({ inset: { left: 500, right: 400 } })).toMatch(/nezbylo místo/);
    expect(add({ thickness: 400 })).toMatch(/nejde udělat s pěnou 400 mm – šablona dovolí jen 150 mm/);
    expect(add({ params: { zaoblení: 500 } })).toMatch(/mimo rozsah/);
    expect(add({ count: 2 })).toMatch(/čalounění tato pole nemá/);
    expect(add({ part: { template: 'bent-bracket' } })).toMatch(/nemá uložení upholstery/);
    expect(add({ part: { template: 'upholstery-plain', materials: { kov: 'x' } } })).toMatch(
      /role kov v díle/,
    );
    const hook = { cabinetId: s.id, kind: 'bracket', host: s.board(top).id };
    expect(err(s.f, 'cabinet.addFitting', { ...hook, cols: 2 })).toMatch(/jen u čalounění/);
    expect(s.c().fittings ?? []).toEqual([]);
  });

  it(`${P} 7: úchytka na čalouněné ploše a náraz do sousedního dílce; odsazení hlášku odstraní`, () => {
    const s = box();
    const [path, handle] = [[], { template: 'handleBar' }];
    expect(err(s.f, 'cabinet.setSpace', { cabinetId: s.id, path, handle })).toBe('');
    s.add(s.board(door));
    expect(cabinetClashes(s.f.model).map((x) => x.message)).toEqual([
      expect.stringMatching(/úchytka na dílci .+ je na čalouněné ploše/),
    ]);
    s.set({ inset: { right: 120, left: 120 } });
    expect(cabinetClashes(s.f.model)).toEqual([]);
    // Záda čalouněná dopředu narazí do dna, boků a dalších dílců uvnitř korpusu.
    const back = s.board((b) => b.role === 'back');
    s.add(back, { side: 'front' });
    expect(
      cabinetClashes(s.f.model)
        .map((x) => x.message)
        .join(),
    ).toMatch(/čalounění desky .+ naráží do dílce/);
  });

  it(`${P} 6: výpis – podklad, pěna, čistý potah v m², vzor, knoflíky a počet polí`, () => {
    const s = box();
    s.add(s.board(door), { part: { template: 'upholstery-diamonds' }, cols: 2, params: { podklad: 12 } });
    const row = cabinetFittings(s.c(), s.f.model).find((r) => r.kind === 'upholstery')!;
    const [p] = s.parts();
    const [w, h, t] = [p!.box.dx, p!.box.dz, 72];
    expect(row.count).toBe(2);
    expect(row.area).toBeCloseTo((2 * (w * h + 2 * (w + h) * t)) / 1e6, 5);
    expect(row.name).toMatch(
      /kosočtverce \d+ × \d+ mm, knoflíků \d+, podklad \d+ × \d+ × 12, pěna 60, potah/,
    );
    expect(row.name).toMatch(/bez přídavku na prošití a záložky/);
    expect(row.material).toBe('Pěna PUR čalounická, Překližka, Látka potahová');
  });

  it(`${P} 2: s otevřenými dvířky jede čalounění s nimi`, () => {
    const s = box();
    s.add(s.board(door));
    const id = s.parts()[0]!.id;
    const pts = (xs: ReturnType<typeof cabinetSolids>) =>
      xs.filter((x) => x.boardId === id).flatMap((x) => placedMesh(x.mesh!.local, x.mesh!.place).points);
    const span = (ps: ReturnType<typeof pts>, a: 'x' | 'y') =>
      Math.round(Math.max(...ps.map((q) => q[a])) - Math.min(...ps.map((q) => q[a])));
    const [shut, open] = [pts(cabinetSolids(s.f.model, s.c())), pts(openCabinetSolids(s.f.model, s.c()))];
    expect([span(open, 'x'), span(open, 'y')]).toEqual([span(shut, 'y'), span(shut, 'x')]);
  });

  it(`${P} 9: zrcadlení prohodí odsazení; schránka přenese vzor i materiály do jiného projektu`, () => {
    const s = box();
    s.add(s.board(door), { part: { template: 'upholstery-piped' }, inset: { left: 100 } });
    const before = s.parts()[0]!.box;
    s.f.run('selection.transform', { cabinetIds: [s.id], mirror: { a: vec(2000, -9), b: vec(2000, 9) } });
    expect(s.last().inset).toEqual({ right: 100 });
    near(s.parts()[0]!.box, { dx: before.dx, dz: before.dz });
    expect(cabinetClashes(s.f.model)).toEqual([]);
    const a = project(0);
    const at = { storeyId: a.storeyId, point: vec(0, 0) };
    const [id] = a.run('cabinet.create', { ...at, width: 800, height: 700, depth: 400, doors: 1 });
    const host = a.model.cabinets[id!]!.boards.find(door)!.id;
    const part = { template: 'upholstery-piped' };
    a.run('cabinet.addFitting', { cabinetId: id, kind: 'upholstery', host, part });
    const to = project(1);
    to.run('clipboard.paste', { package: pack(a, { ids: [id!] }), storeyId: to.storeyId });
    expect(errors(to.model)).toEqual([]);
    const [c] = Object.values(to.model.cabinets);
    const t = to.model.itemTypes[c!.fittings![0]!.typeId!]!;
    expect(t.name).toBe('Hladké s lemem');
    expect(Object.values(t.materials).every((x) => x && to.model.materials[x])).toBe(true);
  });

  it(`${P} 3: každý vzor knihovny jde na desku a nenarazí`, () => {
    for (const template of Object.keys(UPHOLSTERY_LIBRARY)) {
      const s = box({ doors: 0 });
      s.add(
        s.board((b) => top(b) && b.z > 300),
        { part: { template } },
      );
      expect(s.parts(), template).toHaveLength(1);
      expect(cabinetClashes(s.f.model), template).toEqual([]);
    }
  });
});
