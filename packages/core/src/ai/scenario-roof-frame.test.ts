// AI scénář krovu S4b (zadání koordinátora 2026-11-28): generátor krovu na střeše – náhled, vytvoření
// stávajícího krovu, změna nastavení, přepočet po změně střechy, ruční úprava zamkne, „Vrátit generátoru“,
// smazání. Jen JSON voláními nástrojů, stejný výsledek jako okno průvodce a info box.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Preview {
  settings: { rafterTypeId: string; spacing: number; collarHeight: number; status: string };
  roles: Record<string, number>;
  members: { key: string; role: string; length: number }[];
}
interface Frame {
  id: string;
  roofId: string;
  settings: { spacing: number; status: string; collarKind: string };
  beams: number;
  roles: Record<string, number>;
  lockedBeamIds: string[];
}
interface BeamRow {
  id: string;
  role: string;
  status: string;
  generated: boolean;
  locked: boolean;
  end: { z: number };
}

function setup() {
  const c = start();
  const typeId = must(c.ai.call<{ id: string }[]>('roofType.list')[0]).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } },
    shape: 'hip',
    slope: 40,
    overhang: 600,
    refOffset: 3000,
  });
  const frames = () => c.ai.call<Frame[]>('roofFrame.list');
  const beams = (role?: string) => c.ai.call<BeamRow[]>('beam.list', role ? { role } : {});
  return { ...c, roofId: must(roofId), frames, beams };
}

describe('AI scénář: generátor krovu S4b', () => {
  it('S4b: náhled ukáže výchozí nastavení a co vznikne, model se nezmění', () => {
    const c = setup();
    const p = c.ai.call<Preview>('roofFrame.preview', { roofId: c.roofId });
    expect(p.settings.spacing).toBe(900);
    expect(p.settings.status).toBe('new');
    expect(p.roles['hip']).toBe(4);
    expect(p.roles['purlin']).toBe(1);
    expect(p.roles['wallplate']).toBe(4);
    expect(p.roles['rafter']).toBeGreaterThan(20);
    expect(c.beams()).toEqual([]);
  });

  it('S4b: stávající krov uživatele – stav existing, kleštiny ve výšce k podlaží, jeden příkaz', () => {
    const c = setup();
    const [frameId] = c.ai.call<string[]>('roofFrame.create', {
      roofId: c.roofId,
      status: 'existing',
      spacing: 1000,
      collarHeight: 5200,
    });
    const f = must(c.frames()[0]);
    expect(f.id).toBe(frameId);
    expect(f.beams).toBe(c.beams().length);
    expect(c.beams().every((b) => b.status === 'existing' && b.generated)).toBe(true);
    expect(f.roles['collar']).toBeGreaterThan(0);
  });

  it('S4b: změna rozteče a druhu kleštin přepočítá krov (roofFrame.update)', () => {
    const c = setup();
    c.ai.call('roofFrame.create', { roofId: c.roofId });
    const before = must(c.frames()[0]).roles['rafter'] ?? 0;
    c.ai.call('roofFrame.update', { roofId: c.roofId, spacing: 600, collarKind: 'tie' });
    const f = must(c.frames()[0]);
    expect(f.roles['rafter']).toBeGreaterThan(before);
    expect(f.settings.collarKind).toBe('tie');
  });

  it('S4b: změna sklonu střechy přepočítá krokve, posunutá zůstane zamčená, Vrátit generátoru ji vrátí', () => {
    const c = setup();
    c.ai.call('roofFrame.create', { roofId: c.roofId, collars: false });
    const rafter = must(c.beams('rafter')[5]);
    c.ai.call('beam.move', { beamIds: [rafter.id], vector: { x: 0, y: 0, z: 50 } });
    c.ai.call('roof.update', { roofIds: [c.roofId], slope: 30 });
    const locked = must(c.beams().find((b) => b.id === rafter.id));
    expect([locked.locked, locked.end.z]).toEqual([true, rafter.end.z + 50]);
    expect(must(c.frames()[0]).lockedBeamIds).toEqual([rafter.id]);
    c.ai.call('beam.restoreGenerator', { beamIds: [rafter.id] });
    const back = must(c.beams().find((b) => b.id === rafter.id));
    expect(back.locked).toBe(false);
    expect(back.end.z).toBeLessThan(rafter.end.z);
  });

  it('S4b: bez nárožních krokví končí námětky v nároží; smazání krovu smaže jeho trámy', () => {
    const c = setup();
    c.ai.call('roofFrame.create', { roofId: c.roofId, hips: false, collars: false });
    expect(c.beams('hip')).toEqual([]);
    c.ai.call('roofFrame.delete', { roofIds: [c.roofId] });
    expect([c.beams(), c.frames()]).toEqual([[], []]);
    expect(c.ai.raw('roofFrame.update', { roofId: c.roofId }).error?.code).toBe('not-found');
  });
});
