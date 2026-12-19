// Sestavy nábytku A5a (navrh-atyp-nabytek-2 3.11 a kap. 5; akceptační list A5a v STAV-nabytek-atyp).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { assemblyList } from '../queries/assemblies.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';

const N = 'navrh-atyp-nabytek-2 A5';
const LOW = { width: 600, height: 870, depth: 560, plinth: 100 };
const HIGH = { width: 600, height: 700, depth: 350, elevation: 1500 };

/** Linka: 2 spodní a 2 horní skříňky + jedna samostatná (A01–A05 podle pořadí vložení). */
function kitchen() {
  const f = fixture();
  const cab = (x: number, s: Record<string, unknown>) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...s })[0]!;
  const low = [cab(600, LOW), cab(0, LOW)];
  const high = [cab(0, HIGH), cab(600, HIGH)];
  const lone = cab(3000, LOW);
  return { f, low, high, lone };
}
const marks = (f: Fixture, ids: string[]) => ids.map((id) => f.model.cabinets[id]!.mark);
const only = (f: Fixture) => Object.values(f.model.furnitureAssemblies)[0]!;

describe(`${N}: vytvoření a označení`, () => {
  it(`${N} 1: sestava z vybraných atypů dostane další číslo řady, členové A06.1… zleva, spodní řada dřív`, () => {
    const { f, low, high } = kitchen();
    const [id] = f.run('assembly.create', { memberIds: [...low, ...high], name: 'Kuchyňská linka' });
    const a = f.model.furnitureAssemblies[id!]!;
    expect(a.mark).toBe('A06');
    expect(a.ifcClass).toBe('IfcElementAssembly');
    expect(marks(f, [low[1]!, low[0]!, high[0]!, high[1]!])).toEqual(['A06.1', 'A06.2', 'A06.3', 'A06.4']);
    expect(checkIntegrity(f.model).filter((x) => x.severity === 'error')).toEqual([]);
  });

  it(`${N} 1: atyp nejde dát do dvou sestav ani mezi podlažími`, () => {
    const { f, low } = kitchen();
    f.run('assembly.create', { memberIds: low });
    expect(f.editor.execute('assembly.create', { memberIds: [low[0]] }).ok).toBe(false);
  });

  it(`${N} 1: nový atyp po sestavě nedostane její číslo`, () => {
    const { f, low } = kitchen();
    f.run('assembly.create', { memberIds: low });
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 5000, y: 0 }, ...LOW });
    expect(f.model.cabinets[c!]!.mark).not.toBe('A06');
  });
});

describe(`${N}: společný díl – horní krycí deska`, () => {
  it(`${N} 2: krycí deska kryje horní skříňky, 18 mm na jejich horní hraně, jde za šířkou sestavy`, () => {
    const { f, low, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: [...low, ...high] });
    const [wid] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'topCover' });
    const w = f.model.worktops[wid!]!;
    expect(w.name).toBe('Horní krycí deska');
    expect([...w.cabinetIds].sort()).toEqual([...high].sort());
    const g = worktopGeometry(f.model, w)!;
    expect(g.z0).toBeCloseTo(2200, 6);
    expect(g.z1).toBeCloseTo(2218, 6);
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 1200, y: 0 }, ...HIGH });
    f.run('assembly.addMember', { assemblyId: aid, memberIds: [c] });
    f.run('worktop.update', { worktopId: wid, cabinetIds: [...high, c] });
    expect(worktopGeometry(f.model, f.model.worktops[wid!]!)!.pieces[0]!.length).toBeCloseTo(1800, 6);
  });
});

describe(`${N}: posun, otočení, vyjmutí`, () => {
  it(`${N} 3: posun sestavy (členové + díl) posune všechny a označení se nemění`, () => {
    const { f, low, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: [...low, ...high] });
    const [wid] = f.run('assembly.addSharedPart', { assemblyId: aid });
    const before = marks(f, [...low, ...high]);
    f.run('selection.move', {
      cabinetIds: [...low, ...high],
      worktopIds: [wid],
      vector: { x: 1000, y: 500 },
    });
    expect(f.model.cabinets[low[1]!]!.position).toEqual({ x: 1000, y: 500 });
    expect(marks(f, [...low, ...high])).toEqual(before);
  });

  it(`${N} 3: otočení sestavy o 90° zachová pořadí členů`, () => {
    const { f, low, high } = kitchen();
    f.run('assembly.create', { memberIds: [...low, ...high] });
    const before = marks(f, [...low, ...high]);
    f.run('selection.transform', {
      cabinetIds: [...low, ...high],
      rotate: { center: { x: 0, y: 0 }, angleDeg: 90 },
    });
    expect(f.model.cabinets[low[0]!]!.angle).toBeCloseTo(90, 6);
    expect(marks(f, [...low, ...high])).toEqual(before);
  });

  it(`${N} 4: vyjmutý člen dostane vlastní volné označení, deska se zkrátí, ostatní se přečíslují`, () => {
    const { f, low, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: [...low, ...high] });
    const [wid] = f.run('assembly.addSharedPart', { assemblyId: aid });
    f.run('assembly.removeMember', { assemblyId: aid, memberIds: [high[0]] });
    expect(f.model.cabinets[high[0]!]!.mark).toMatch(/^A\d\d$/);
    expect(f.model.worktops[wid!]!.cabinetIds).toEqual([high[1]]);
    expect(f.model.cabinets[high[1]!]!.mark).toBe('A06.3');
  });

  it(`${N} 4: smazaný atyp ze sestavy vypadne; sestava bez členů zanikne i s deskou a s upozorněním`, () => {
    const { f, low, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: high });
    f.run('assembly.addSharedPart', { assemblyId: aid });
    f.run('selection.delete', { cabinetIds: [high[0]] });
    expect(only(f).memberIds).toEqual([high[1]]);
    const r = f.editor.execute('selection.delete', { cabinetIds: [high[1]] });
    expect(r.ok).toBe(true);
    expect(f.model.furnitureAssemblies).toEqual({});
    expect(Object.values(f.model.worktops)).toEqual([]);
    expect(JSON.stringify(r)).toContain('Sestava A06 zanikla');
    expect(low).toHaveLength(2);
  });

  it(`${N} 4: rozpuštění vrátí členům vlastní označení a smaže společné díly`, () => {
    const { f, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: high });
    f.run('assembly.addSharedPart', { assemblyId: aid });
    f.run('assembly.dissolve', { assemblyId: aid });
    expect(f.model.furnitureAssemblies).toEqual({});
    expect(Object.values(f.model.worktops)).toEqual([]);
    expect(marks(f, high).every((m) => /^A\d\d$/.test(m))).toBe(true);
  });

  it(`${N} 3: kopie celé sestavy vytvoří novou sestavu s novým číslem a vlastní krycí deskou`, () => {
    const { f, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: high });
    const [wid] = f.run('assembly.addSharedPart', { assemblyId: aid });
    f.run('selection.copy', { cabinetIds: high, worktopIds: [wid], vectors: [{ x: 0, y: 2000 }] });
    const all = Object.values(f.model.furnitureAssemblies);
    expect(all.map((a) => a.mark).sort()).toEqual(['A06', 'A07']);
    const copy = all.find((a) => a.id !== aid)!;
    expect(Object.values(f.model.worktops).filter((w) => w.assemblyId === copy.id)).toHaveLength(1);
    expect(copy.memberIds.map((id) => f.model.cabinets[id]!.mark).sort()).toEqual(['A07.1', 'A07.2']);
  });
});

describe(`${N}: dotaz pro AI`, () => {
  it(`${N} 8: assembly.list vrací členy v pořadí označení a společné díly`, () => {
    const { f, low, high } = kitchen();
    const [aid] = f.run('assembly.create', { memberIds: [...low, ...high], name: 'Kuchyňská linka' });
    const [wid] = f.run('assembly.addSharedPart', { assemblyId: aid });
    f.run('assembly.setName', { assemblyId: aid, name: 'Linka K1' });
    const [a] = assemblyList.run(f.model, {}) as {
      name: string;
      members: { id: string; mark: string }[];
      sharedParts: { id: string }[];
    }[];
    expect(a!.name).toBe('Linka K1');
    expect(a!.members.map((m) => m.mark)).toEqual(['A06.1', 'A06.2', 'A06.3', 'A06.4']);
    expect(a!.members[0]!.id).toBe(low[1]);
    expect(a!.sharedParts.map((p) => p.id)).toEqual([wid]);
  });
});
