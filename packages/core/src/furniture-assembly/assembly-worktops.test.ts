// Pracovní deska v editoru sestavy (navrh-skupina-sestava 3.6, etapa S3).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { assemblyWorktops, worktopCabinetsFor, worktopsOfAssembly } from './assembly-worktops.ts';

const N = 'navrh-skupina-sestava 3.6 / S3';

function kitchen() {
  const f = fixture();
  const cab = (x: number, elevation = 0, height = 820) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 20000 },
      width: 600,
      height,
      depth: 560,
      plinth: 100,
      ...(elevation && { elevation, plinth: 0, height: 700, depth: 350 }),
    })[0]!;
  const low = [cab(0), cab(600)];
  const up = cab(0, 1500);
  const [aid] = f.run('assembly.create', { memberIds: [...low, up] });
  return { f, low, up, a: () => f.model.furnitureAssemblies[aid!]! };
}

describe(`${N}: pracovní deska v editoru sestavy`, () => {
  it(`${N}: bez výběru bere deska spodní řadu, s výběrem vybrané kusy`, () => {
    const { f, low, up, a } = kitchen();
    expect(worktopCabinetsFor(f.model, a(), []).sort()).toEqual([...low].sort());
    expect(worktopCabinetsFor(f.model, a(), [low[1]!, 'cizi'])).toEqual([low[1]]);
    expect(worktopCabinetsFor(f.model, a(), [up])).toEqual([up]);
  });

  it(`${N}: deska skříněk sestavy patří sestavě a kreslí se v její soustavě nad skříňkami`, () => {
    const { f, low, a } = kitchen();
    const [wt] = f.run('worktop.create', { cabinetIds: low });
    expect(worktopsOfAssembly(f.model, a()).map((w) => w.id)).toEqual([wt]);
    const [d] = assemblyWorktops(f.model, a());
    expect(Math.round(d!.box.x1 - d!.box.x0)).toBe(1200);
    expect(Math.round(d!.box.z0)).toBe(820);
    expect(Math.round(d!.box.z1 - d!.box.z0)).toBe(38);
  });
});
