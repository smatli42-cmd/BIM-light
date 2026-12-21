// AI scénář S2 (docs/navrh-skupina-sestava.md 3.5, 3.9, kap. 4): stěna + kus sestavy → skupina se sestavou
// (selection.wholeKind řekne předem), propojená kopie skupiny s vlastní sestavou, sloučení dvou sestav
// (editor nábytku) a odmítnutí skupiny v sestavě. Myš (Ctrl+G, Tab, seznam Prvky skupiny) volá tytéž příkazy.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Kind {
  kind: 'assembly' | 'group';
  memberIds: string[];
  reason: string;
}
interface Asm {
  id: string;
  mark: string;
  name: string;
  memberIds: string[];
  joinCabinetIds: string[];
  joinAssemblyIds: string[];
}

describe('AI scénář: sestava ve skupině a sloučení sestav (S2)', () => {
  it('navrh-skupina-sestava 3.5, 3.9, kap. 4: skupina se sestavou, propojená kopie, sloučení, odmítnutí', () => {
    const c = start();
    const box = { storeyId: c.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
    const cab = (x: number) => must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x, y: 0 } })[0]);
    const pts = [
      { x: 0, y: 1500 },
      { x: 3000, y: 1500 },
    ];
    const wall = must(
      c.ai.call<string[]>('wall.chain', { storeyId: c.storeyId, typeId: c.typeId, points: pts })[0],
    );
    const line = [0, 600, 1200].map(cab);
    const a = must(c.ai.call<string[]>('assembly.create', { memberIds: line, name: 'Linka' })[0]);

    // AI se nejdřív zeptá, co Seskupit udělá: stěna + jeden kus → skupina, sestava do ní jde celá.
    const k = c.ai.call<Kind>('selection.wholeKind', { ids: [wall, must(line[0])] });
    expect(k.kind).toBe('group');
    expect(k.reason).toMatch(/nábytková sestava A\d+ do ní půjde celá/);
    const g = must(
      c.ai.call<string[]>('group.create', { memberIds: [wall, must(line[0])], name: 'Kuchyňka' })[0],
    );
    const groups = () =>
      c.ai.call<{ id: string; memberIds: string[]; assemblyIds: string[] }[]>('group.list');
    expect(groups()[0]).toMatchObject({ memberIds: [wall, a], assemblyIds: [a] });

    // Propojená kopie má vlastní sestavu; změna kusu v jedné se přenese do druhé.
    c.ai.call('group.copy', { groupId: g, vector: { x: 5000, y: 0 }, linked: true });
    const copies = groups();
    expect(copies).toHaveLength(2);
    const own = copies.map((x) => must(x.assemblyIds[0]));
    expect(new Set(own).size).toBe(2);
    c.ai.call('cabinet.update', { cabinetId: line[0], elevation: 50 });
    const cabs = c.ai.call<{ id: string; elevation: number }[]>('cabinet.list');
    expect(cabs.filter((x) => x.elevation === 50)).toHaveLength(2);

    // Skupina do sestavy nejde (kap. 4). Seskupit nad dvěma sestavami = skupina (pokyn 2026-12-21);
    // sloučení je v editoru nábytku: assembly.create nad sestavami je slije do první.
    expect(() => c.ai.call('assembly.create', { memberIds: [g] })).toThrow(/sestava nesmí obsahovat skupinu/);
    const b1 = must(
      c.ai.call<string[]>('assembly.create', { memberIds: [cab(9000), cab(9600)], name: 'Levá' })[0],
    );
    const b2 = must(c.ai.call<string[]>('assembly.create', { memberIds: [cab(10200)], name: 'Pravá' })[0]);
    const before = c.ai.call<Asm[]>('assembly.list').find((x) => x.id === b1)!;
    // Editor nábytku nabídne Sloučit s jinou sestavou jen pro sestavy mimo skupinu (jako b1) – AI vidí totéž.
    expect(before.joinAssemblyIds).toContain(b2);
    expect(before.joinAssemblyIds).not.toContain(a);
    expect(c.ai.call<Kind>('selection.wholeKind', { ids: [b1, b2] }).kind).toBe('group');
    expect(c.ai.call<string[]>('assembly.create', { memberIds: [b1, b2] })).toEqual([b1]);
    const after = c.ai.call<Asm[]>('assembly.list');
    expect(after.find((x) => x.id === b2)).toBeUndefined();
    expect(after.find((x) => x.id === b1)).toMatchObject({ mark: before.mark, name: 'Levá' });
    expect(after.find((x) => x.id === b1)?.memberIds).toHaveLength(3);
  });

  it('navrh-skupina-sestava 3.1 (pokyn 2026-12-21): 4 volné skříně → sestava ze 2 → sestava + 2 zbylé = skupina; přidání skříně v editoru', () => {
    const c = start();
    const box = { storeyId: c.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
    const cab = (x: number) => must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x, y: 0 } })[0]);
    const [x1, x2, x3, x4] = [0, 600, 1200, 1800].map(cab) as [string, string, string, string];
    expect(c.ai.call<Kind>('selection.wholeKind', { ids: [x1, x2] }).kind).toBe('assembly');
    const a = must(c.ai.call<string[]>('assembly.create', { memberIds: [x1, x2] })[0]);
    const k = c.ai.call<Kind>('selection.wholeKind', { ids: [a, x3, x4] });
    expect(k.kind).toBe('group');
    expect(k.reason).toMatch(/volné skříně \(2\) jako prvky/);
    // Přidat skříň do sestavy (editor nábytku): nabídka = joinCabinetIds, příkaz assembly.addMember.
    const asm = () => c.ai.call<Asm[]>('assembly.list').find((x) => x.id === a)!;
    expect(asm().joinCabinetIds).toEqual([x3, x4]);
    c.ai.call('assembly.addMember', { assemblyId: a, memberIds: [x3] });
    expect(asm().memberIds).toHaveLength(3);
    expect(asm().joinCabinetIds).toEqual([x4]);
  });
});
