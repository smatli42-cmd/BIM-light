// AI scénář – sestavy nábytku (navrh-atyp-nabytek-2 kap. 5 A5 body 1–4 a 6): kuchyňská linka jen JSON voláními –
// čtyři skříňky do sestavy (assembly.create), horní krycí deska (assembly.addSharedPart), přejmenování, posun
// sestavy výběrem členů a dílů, vyjmutí člena, výkres atypu sestavy a kontrola dotazem assembly.list.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 / A5';

interface Assembly {
  id: string;
  mark: string;
  name: string;
  members: { id: string; mark: string }[];
  sharedParts: { id: string; name: string }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: kuchyňská linka ze 4 skříněk – sestava, krycí deska, posun, vyjmutí a výkres`, () => {
    const c = start();
    room(c);
    const cab = (x: number, s: Record<string, unknown>) =>
      must(c.ai.call<string[]>('cabinet.create', { storeyId: c.storeyId, point: { x, y: 500 }, ...s })[0]);
    const low = { width: 600, height: 870, depth: 560, plinth: 100 };
    const high = { width: 600, height: 700, depth: 350, elevation: 1500 };
    const ids = [cab(500, low), cab(1100, low), cab(500, high), cab(1100, high)];
    const [aid] = c.ai.call<string[]>('assembly.create', { memberIds: ids });
    c.ai.call('assembly.setName', { assemblyId: aid, name: 'Kuchyňská linka' });
    const [cover] = c.ai.call<string[]>('assembly.addSharedPart', { assemblyId: aid, kind: 'topCover' });
    const list = () => must(c.ai.call<Assembly[]>('assembly.list', {})[0]);
    expect(list().mark).toBe('A05');
    expect(list().members.map((m) => m.mark)).toEqual(['A05.1', 'A05.2', 'A05.3', 'A05.4']);
    expect(list().sharedParts.map((p) => p.name)).toEqual(['Horní krycí deska']);

    c.ai.call('selection.move', { cabinetIds: ids, worktopIds: [cover], vector: { x: 200, y: 0 } });
    expect(list().members.map((m) => m.mark)).toEqual(['A05.1', 'A05.2', 'A05.3', 'A05.4']);

    c.ai.call('assembly.removeMember', { assemblyId: aid, memberIds: [ids[3]] });
    expect(list().members).toHaveLength(3);

    const [plan] = c.ai.call<string[]>('assembly.createDrawingViews', { assemblyId: aid });
    expect(plan).toBeTruthy();
  });
});
