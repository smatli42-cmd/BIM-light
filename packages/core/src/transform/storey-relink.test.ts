// Kopie na jiné podlaží nesmí zůstat navázaná na prvek původního podlaží (revize 50-1): vazba na prvek
// zkopírovaný zároveň jde za jeho kopií, volitelná vazba na prvek mimo výběr se zruší.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';

function scene() {
  const f = fixture();
  const wall = f.line(vec(0, 0), vec(6000, 0));
  const [plate] = f.run('beam.onWall', { wallIds: [wall] });
  const [stair] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 600),
    width: 1000,
    railings: 'none',
  });
  f.run('stair.update', { stairId: stair, wallId: wall });
  const [s2] = f.run('storey.insert', { storeyId: f.storeyId, where: 'above' });
  return { f, wall, plate: plate as Id, stair: stair as Id, s2: s2 as Id };
}

const beamOf = (f: ReturnType<typeof fixture>, id: Id) => {
  const b = f.model.elements[id];
  if (b?.category !== 'beam') throw new Error('není trám');
  return b;
};

describe('revize 50-1: vazby kopií na jiném podlaží', () => {
  it('revize 50-1: schodiště vetknuté do stěny zkopírované se stěnou jde za kopií stěny; trám drží kopii zdi (RD-85)', () => {
    const { f, wall, plate, stair, s2 } = scene();
    const sel = { wallIds: [wall], beamIds: [plate], stairIds: [stair] };
    const made = f.run('selection.copy', { ...sel, vector: { x: 0, y: 0 }, storeyId: s2 });
    const wallCopy = made.find((id) => f.model.elements[id]?.category === 'wall');
    const plateCopy = beamOf(f, made.find((id) => f.model.elements[id]?.category === 'beam') as Id);
    // Pozednice drží zeď zkopírovanou s ní (rozhodnutí 24. 12. 2026, RD-85) a stojí na stejném místě.
    expect(plateCopy.place).toMatchObject({ kind: 'wall', wallId: wallCopy });
    expect(plateCopy.start).toEqual(beamOf(f, plate).start);
    expect(f.model.stairs[made.find((id) => f.model.stairs[id]) as Id]?.wallId).toBe(wallCopy);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 50-1: bez stěny ve výběru ztratí kopie schodiště vetknutí (nic nemíří na původní podlaží)', () => {
    const { f, plate, stair, s2 } = scene();
    const sel = { beamIds: [plate], stairIds: [stair] };
    const made = f.run('selection.copy', { ...sel, vector: { x: 0, y: 0 }, storeyId: s2 });
    const plateCopy = beamOf(f, made.find((id) => f.model.elements[id]?.category === 'beam') as Id);
    expect(plateCopy.place).toBeUndefined();
    expect(plateCopy.storeyId).toBe(s2);
    expect(f.model.stairs[made.find((id) => f.model.stairs[id]) as Id]?.wallId).toBeNull();
    // Originály si vazby nechají.
    expect(beamOf(f, plate).place?.kind).toBe('wall');
    expect(f.model.stairs[stair]?.wallId).not.toBeNull();
  });
});
