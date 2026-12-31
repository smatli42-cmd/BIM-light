// Rámeček uloženého pohledu (pokyn uživatele 2026-12-31): jedno místo pozná uložený pohled ve všech druzích oken
// a shoduje se se seznamem Obsah › Pohledy.
import { buildSample, createGlobalId, findSample, organizerViews, type Sample } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { openBeside } from '../ui/samples/open.ts';
import { groupUi } from './groups.ts';
import { Session } from './session.ts';

vi.mock('../flags.ts', async (real) => ({
  ...(await real<typeof import('../flags.ts')>()),
  flag: () => true,
}));
const { framedView, leaveSavedView, savedWindowOf } = await import('./saved-window.ts');

const T = 'pokyn uživatele 2026-12-31 / rámeček pohledu';
const session = (key: string) => {
  const s = new Session(buildSample(findSample(key) as Sample, () => createGlobalId()));
  openBeside(s, key);
  return s;
};

describe(T, () => {
  it.each(['ramecek-pohledu', 'obsah-dlouhy', 'vykres-kusu'])(
    `${T} 1: rámeček mají právě pohledy z Obsah › Pohledy, všechny druhy (ukázka %s)`,
    (key) => {
      const m = session(key).model;
      const kinds = [
        ['view', 'plan', m.views],
        ['section', 'section', m.sections],
        ['roomElevation', 'roomElevation', m.roomElevations],
        ['view3d', '3d', m.views3d],
      ] as const;
      const framed = kinds.flatMap(([kind, tab, all]) =>
        Object.keys(all)
          .filter((id) => savedWindowOf(m, { kind: tab, id }))
          .map((id) => `${kind} ${id}`),
      );
      expect(framed.sort()).toEqual(
        organizerViews(m)
          .map((v) => `${v.kind} ${v.id}`)
          .sort(),
      );
    },
  );

  it(`${T} 2: ukázka má vlevo pracovní okno bez rámečku a vpravo uložený pohled s názvem`, () => {
    const s = session('ramecek-pohledu');
    const at = (i: number) => framedView(s, { kind: 'plan', id: s.windows[i]?.viewId ?? '' });
    expect(s.windows).toHaveLength(2);
    expect(at(0)).toBeNull();
    expect(at(1)?.name).toBe('Výkres 1.NP');
    const kinds = new Set(organizerViews(s.model).map((v) => v.kind));
    expect([...kinds]).toEqual(['view', 'section', 'view3d']);
  });

  it(`${T} 3: klik na štítek vrátí to okno do pracovního okna podlaží, druhé se nezmění`, () => {
    const s = session('ramecek-pohledu');
    const [work, saved] = s.windows.map((w) => w.viewId);
    leaveSavedView(s, 1, savedWindowOf(s.model, { kind: 'plan', id: saved as string })?.storeyId as string);
    expect(s.active).toBe(1);
    expect(s.windows.map((w) => w.viewId)).toEqual([work, work]);
    expect(s.model.views[saved as string]?.saved).toBe(true);
  });

  it(`${T} 4: úprava skupiny má vlastní rámeček, uložený pohled ustoupí; výkres a výkaz rámeček nemají`, () => {
    const s = session('ramecek-pohledu');
    const tab = { kind: 'plan', id: s.windows[1]?.viewId ?? '' } as const;
    groupUi(s).edit = { groupId: 'g', start: {} as never, base: s.model };
    expect(framedView(s, tab)).toBeNull();
    groupUi(s).edit = null;
    expect(framedView(s, tab)).not.toBeNull();
    const sheet = Object.keys(s.model.sheets)[0] as string;
    expect(framedView(s, { kind: 'sheet', id: sheet })).toBeNull();
  });
});
