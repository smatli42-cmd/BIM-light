// AI scénář – profily (navrh-atyp-nabytek-2 kap. 5 A3 příklady 1, 6, 8): jen JSON voláními vlys ze šablony,
// nakreslený profil lišty z obrysu s otvorem, řídicí kóta a celková šířka (profile.setDimValue), dotaz
// profile.list a šatní tyč s vlastním profilem (cabinet.setRails › profileId, cabinet.spaces › rails).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 A3a';

interface ProfileRow {
  id: string;
  name: string;
  width: number;
  height: number;
  usedBy: string[];
}
interface List {
  profiles: ProfileRow[];
  templates: { key: string }[];
  profile?: ProfileRow & { dims: { id: string; value: number }[] };
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} příklad 1 a 8: vlys 70 → 60, nakreslená lišta s otvorem a kótou`, () => {
    const c = start();
    const list = (profileId?: string) => c.ai.call<List>('profile.list', profileId ? { profileId } : {});
    expect(list().templates.map((t) => t.key)).toContain('vlys-70x20');
    const vlys = must(c.ai.call<string[]>('profile.create', { template: 'vlys-70x20', name: 'Vlys 60' })[0]);
    c.ai.call('profile.setDimValue', { profileId: vlys, dimId: 'width', value: 60 });
    expect(list(vlys).profile).toMatchObject({ name: 'Vlys 60', width: 60, height: 20 });
    // Lišta 60 × 30 s kruhovým otvorem ø 10 (kruh = dva půloblouky, bulge 1).
    const lista = must(c.ai.call<string[]>('profile.create', { name: 'Lišta' })[0]);
    const rect = [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 30 },
      { x: 0, y: 30 },
    ];
    c.ai.call('profile.addRing', { profileId: lista, ring: { points: rect } });
    const hole = [
      { x: 35, y: 15 },
      { x: 25, y: 15 },
    ];
    c.ai.call('profile.addRing', { profileId: lista, ring: { points: hole, bulges: [1, 1] } });
    const [k] = c.ai.call<string[]>('profile.addDim', {
      profileId: lista,
      a: { ring: 0, index: 1 },
      b: { ring: 0, index: 2 },
      dir: 'y',
    });
    c.ai.call('profile.setDimValue', { profileId: lista, dimId: k, value: 40 });
    expect(list(lista).profile).toMatchObject({ width: 60, height: 40, dims: [{ id: 'k1', value: 40 }] });
  });

  it(`${P} příklad 6: šatní tyč s vlastním profilem z knihovny`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 1200 },
        ...{ width: 1054, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 1 },
      })[0],
    );
    const pid = must(c.ai.call<string[]>('profile.create', { template: 'round-25', name: 'Tyč kulatá' })[0]);
    c.ai.call('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ kind: 'fixed', floor: 1800, profileId: pid }],
    });
    const spaces = c.ai.call<{ spaces: { rails: { profile?: { name: string; width: number } }[] }[] }>(
      'cabinet.spaces',
      { cabinetId: id },
    );
    expect(spaces.spaces[0]?.rails[0]?.profile).toMatchObject({ name: 'Tyč kulatá', width: 25 });
    expect(c.ai.call<List>('profile.list', {}).profiles[0]?.usedBy).toEqual([id]);
  });
});
