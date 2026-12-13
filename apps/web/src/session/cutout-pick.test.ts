import { describe, expect, it } from 'vitest';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { pickCutout, pickedCutout } from './cutout-pick.ts';
import { Selection } from './selection.ts';
import type { Session } from './session.ts';

const N = 'STAV-nabytek E4e připomínka 2026-12-13 / 2 (kontrola rozdílu)';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

describe(`${N}: zvolený výřez nepřežije změnu výběru ani smazání`, () => {
  it(`${N}: po odebrání výřezu a novém se stejným id není zvolený; po přepnutí výběru také ne`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    const [wt] = f.run('worktop.create', { cabinetIds: [c!] });
    const add = () => f.run('cutout.add', { worktopId: wt, x: 300, y: 300, width: 200, depth: 200 })[0]!;
    const selection = new Selection();
    selection.only('worktopIds', [wt!]);
    const s = {
      selection,
      get model() {
        return f.model;
      },
      changed: () => {},
    } as unknown as Session;
    const v = add();
    pickCutout(s, wt!, v);
    expect(pickedCutout(s)?.c.id).toBe(v);
    f.run('cutout.remove', { worktopId: wt, cutoutId: v });
    expect(pickedCutout(s)).toBeNull();
    expect(add()).toBe(v);
    expect(pickedCutout(s)).toBeNull();
    pickCutout(s, wt!, v);
    selection.only('cabinetIds', [c!]);
    expect(pickedCutout(s)).toBeNull();
    selection.only('worktopIds', [wt!]);
    expect(pickedCutout(s)).toBeNull();
  });
});
