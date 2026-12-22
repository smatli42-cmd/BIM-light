// navrh-skupina-sestava 3.5, 3.9, kap. 4 (S2): sestava jako člen skupiny, propojené kopie, sloučení sestav.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

interface Kind {
  kind: 'assembly' | 'group';
  memberIds: string[];
  reason: string;
}
interface Asm {
  id: string;
  mark: string;
  memberIds: string[];
  members: { id: string; mark: string }[];
}
interface Grp {
  id: string;
  memberIds: string[];
  assemblyIds: string[];
}

const N = 'navrh-skupina-sestava';
const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

function scene() {
  const c = start();
  const cab = (x: number, y = 0) =>
    must(c.ai.call<string[]>('cabinet.create', { storeyId: c.storeyId, ...BOX, point: { x, y } })[0]);
  const wall = () =>
    must(
      c.ai.call<string[]>('wall.chain', {
        storeyId: c.storeyId,
        typeId: c.typeId,
        points: [
          { x: 0, y: 1500 },
          { x: 3000, y: 1500 },
        ],
      })[0],
    );
  const assembly = (ids: string[], name: string) =>
    must(c.ai.call<string[]>('assembly.create', { memberIds: ids, name })[0]);
  const asm = () => c.ai.call<Asm[]>('assembly.list');
  const groups = () => c.ai.call<Grp[]>('group.list');
  return { c, cab, wall, assembly, asm, groups };
}

describe(`${N} S2: sestava ve skupině`, () => {
  it(`${N} 3.5: stěna + kus sestavy → skupina se stěnou a celou sestavou, řádek „Nábytková sestava A…“ (název podle pokynu 2026-12-21)`, () => {
    const { c, cab, wall, assembly, groups } = scene();
    const pieces = [cab(0), cab(600)];
    const a = assembly(pieces, 'Linka');
    c.ai.call('worktop.create', { cabinetIds: pieces, mark: 'PD1' });
    const w = wall();
    const k = c.ai.call<Kind>('selection.wholeKind', { ids: [w, pieces[0]] });
    expect(k).toMatchObject({ kind: 'group' });
    expect(k.reason).toMatch(/nábytková sestava A\d+ do ní půjde celá/);
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [w, must(pieces[0])], name: 'Kuchyň' });
    expect(groups()[0]).toMatchObject({ id: g, memberIds: [w, a], assemblyIds: [a] });
    const rows = c.ai.call<{ id: string; label: string }[]>('group.members', { groupId: g });
    expect(rows.map((r) => r.id)).toEqual([w, a]);
    expect(rows[1]?.label).toMatch(/^Nábytková sestava A\d+ Linka$/);
    expect(c.ai.call<{ groupId: string }>('group.of', { id: must(pieces[1]) }).groupId).toBe(g);
  });

  it(`${N} 3.5: propojená kopie skupiny má vlastní sestavu, úprava kusu se propíše a značky zůstanou`, () => {
    const { c, cab, wall, assembly, asm } = scene();
    const pieces = [cab(0), cab(600)];
    const a = assembly(pieces, 'Linka');
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [wall(), a], name: 'Kuchyň' });
    c.ai.call('group.copy', { groupId: g, vector: { x: 0, y: 4000 }, count: 1, linked: true });
    const list = asm();
    expect(list).toHaveLength(2);
    const marks = list.map((x) => x.mark);
    // Stejné sestavy mají stejné označení (STAV-interier Označení po druzích), id má každá své.
    expect(new Set(marks).size).toBe(1);
    const copy = must(list.find((x) => x.id !== a));
    expect(copy.memberIds).toHaveLength(2);
    c.ai.call('cabinet.update', { cabinetId: must(pieces[0]), elevation: 50 });
    const after = asm();
    expect(after.map((x) => x.mark)).toEqual(marks);
    const copied = must(after.find((x) => x.id === copy.id));
    const cabs = c.ai.call<{ id: string; elevation: number }[]>('cabinet.list');
    const el = (id: string) => cabs.find((x) => x.id === id)?.elevation;
    expect(el(must(copied.memberIds[0]))).toBe(50);
    expect(copied.id).toBe(copy.id);
    expect(copied.members.map((x) => x.mark)).toEqual(copy.members.map((x) => x.mark));
  });

  it(`${N} 3.1 (pokyn 2026-12-21): Seskupit nad dvěma sestavami = skupina, obě sestavy v ní celé`, () => {
    const { c, cab, assembly, asm, groups } = scene();
    const a = assembly([cab(0), cab(600)], 'Linka');
    const b = assembly([cab(1200), cab(1800)], 'Linka 2');
    const [first, second] = asm();
    const k = c.ai.call<Kind>('selection.wholeKind', { ids: [a, b] });
    expect(k.kind).toBe('group');
    expect(k.reason).toBe(
      `Výběr obsahuje nábytkovou sestavu – vznikne skupina, nábytkové sestavy ${first?.mark}, ${second?.mark} do ní půjdou celé`,
    );
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [a, b], name: 'Kuchyň' });
    expect(groups()[0]).toMatchObject({ id: g, memberIds: [a, b], assemblyIds: [a, b] });
    expect(asm()).toHaveLength(2);
  });

  it(`${N} 3.1 (pokyn 2026-12-21): sestava + 2 volné skříně → skupina, skříně jako prvky`, () => {
    const { c, cab, assembly, groups } = scene();
    const [x1, x2, x3, x4] = [cab(0), cab(600), cab(1200), cab(1800)];
    const a = assembly([must(x1), must(x2)], 'Linka');
    const k = c.ai.call<Kind>('selection.wholeKind', { ids: [must(x1), must(x3), must(x4)] });
    expect(k.kind).toBe('group');
    expect(k.reason).toMatch(/volné skříně \(2\) jako prvky/);
    c.ai.call('group.create', { memberIds: [a, must(x3), must(x4)] });
    expect(groups()[0]).toMatchObject({ memberIds: [a, x3, x4], assemblyIds: [a] });
  });

  it(`${N} 3.9 (editor nábytku): assembly.create nad dvěma sestavami je sloučí do první, kusy se přečíslují`, () => {
    const { c, cab, assembly, asm } = scene();
    const a = assembly([cab(0), cab(600)], 'Linka');
    const b = assembly([cab(1200), cab(1800)], 'Linka 2');
    const [first] = asm();
    const [id] = c.ai.call<string[]>('assembly.create', { memberIds: [a, b] });
    expect(id).toBe(a);
    const [only] = asm();
    expect(asm()).toHaveLength(1);
    expect(only?.mark).toBe(first?.mark);
    expect(only?.members.map((x) => x.mark)).toEqual([1, 1, 1, 1].map((i) => `${first?.mark}.${i}`));
  });

  it(`${N} 3.9: sloučení ve skupině – skupina drží výslednou sestavu`, () => {
    const { c, cab, wall, assembly, groups } = scene();
    const a = assembly([cab(0), cab(600)], 'Linka');
    const b = assembly([cab(1200), cab(1800)], 'Linka 2');
    const w = wall();
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [w, a, b] });
    expect(c.ai.call<Kind>('selection.wholeKind', { ids: [a, b], withinGroupId: g }).kind).toBe('group');
    c.ai.call('assembly.create', { memberIds: [a, b] });
    expect(groups()[0]?.memberIds).toEqual([w, a]);
  });

  it(`${N} kap. 4: skupina do sestavy nejde, kusy z různých skupin nejdou`, () => {
    const { c, cab, wall, groups } = scene();
    const x = [cab(0), cab(600)];
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [wall(), ...x] });
    expect(() => c.ai.call('assembly.create', { memberIds: [g] })).toThrow(/Skupina nejde do sestavy/);
    const y = cab(3000);
    expect(() => c.ai.call('assembly.create', { memberIds: [must(x[0]), y] })).toThrow(/různých skupinách/);
    // Kusy přímo ve skupině: sestava je ve skupině nahradí.
    const [a] = c.ai.call<string[]>('assembly.create', { memberIds: x });
    expect(groups()[0]?.assemblyIds).toEqual([a]);
  });

  it(`${N} Rozhodl Code S2 6: rozpustit sestavu ve skupině – kusy a deska zůstanou ve skupině`, () => {
    const { c, cab, wall, assembly, groups } = scene();
    const pieces = [cab(0), cab(600)];
    const a = assembly(pieces, 'Linka');
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: pieces, mark: 'PD1' });
    const w = wall();
    c.ai.call('group.create', { memberIds: [w, a] });
    c.ai.call('assembly.dissolve', { assemblyId: a });
    expect(groups()[0]?.memberIds).toEqual([w, ...pieces, wt]);
  });

  it(`${N} Rozhodl Code S2 6: zrušit skupinu – sestava zůstane celá`, () => {
    const { c, cab, wall, assembly, asm } = scene();
    const a = assembly([cab(0), cab(600)], 'Linka');
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [wall(), a] });
    c.ai.call('group.ungroup', { groupIds: [g] });
    expect(c.ai.call<unknown[]>('group.list')).toHaveLength(0);
    expect(asm().map((x) => x.id)).toEqual([a]);
  });

  it(`${N} kontrola S2: Upravit skupinu – kus sestavy přidá / odebere celou sestavu, žádný kus dvakrát`, () => {
    const { c, cab, wall, assembly, groups } = scene();
    const pieces = [cab(0), cab(600)];
    const a = assembly(pieces, 'Linka');
    const b = assembly([cab(1200), cab(1800)], 'Linka 2');
    const w = wall();
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [w, a] });
    c.ai.call('group.setMembers', { groupId: g, add: [must(pieces[1])] });
    expect(groups()[0]?.memberIds).toEqual([w, a]);
    c.ai.call('group.setMembers', { groupId: g, add: [b] });
    expect(groups()[0]?.memberIds).toEqual([w, a, b]);
    c.ai.call('group.setMembers', { groupId: g, remove: [must(pieces[0])] });
    expect(groups()[0]?.memberIds).toEqual([w, b]);
    expect(c.ai.call('model.integrity')).toMatchObject({ errors: 0 });
  });

  it(`${N} 3.5: kus přidaný do sestavy v jedné propojené kopii se objeví i v druhé`, () => {
    const { c, cab, wall, assembly, asm } = scene();
    const a = assembly([cab(0), cab(600)], 'Linka');
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [wall(), a], name: 'Kuchyň' });
    c.ai.call('group.copy', { groupId: g, vector: { x: 0, y: 4000 }, count: 1, linked: true });
    c.ai.call('assembly.addMember', { assemblyId: a, memberIds: [cab(1200)] });
    expect(asm().map((x) => x.memberIds.length)).toEqual([3, 3]);
    expect(c.ai.call('model.integrity')).toMatchObject({ errors: 0 });
  });
});
