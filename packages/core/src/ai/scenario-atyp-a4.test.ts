// AI scénář – stoly na míru a doplňky (navrh-atyp-nabytek-2 kap. 5 A4 bod 6): kancelář jen JSON voláními –
// pracovní stůl s rámem z jeklu (cabinet.createTable), změna profilu podnože (cabinet.setTable), průchodka,
// výklopný blok zásuvek a zásuvka pod deskou (předměty: item.place s mount na desce stolu, navrh-jednotny-
// predmet J3) a kontrola dotazy cabinet.table, item.list a cabinet.parts.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 / A4 6';

interface Tables {
  templates: { key: string; width: number }[];
  tables: {
    id: string;
    table: { width: number; depth: number; height: number; base: string; profileId: string };
    profile: string | null;
    top: { boardId: string; cutouts: { shape: string }[] };
    base: { partId: string; gen: string }[];
    items: { id: string; template: string }[];
  }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: kancelář – stůl s rámem z jeklu, profil 60 × 30, průchodka, blok zásuvek a zásuvka`, () => {
    const c = start();
    room(c);
    const tables = () => c.ai.call<Tables>('cabinet.table', {});
    expect(tables().templates.map((t) => t.key)).toContain('table-office');
    const id = must(
      c.ai.call<string[]>('cabinet.createTable', {
        storeyId: c.storeyId,
        point: { x: 500, y: 500 },
        ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
      })[0],
    );
    const t = () => must(tables().tables.find((x) => x.id === id));
    expect(t().profile).toBe('Jekl 40 × 40 × 2');
    expect(t().base).toHaveLength(8);
    c.ai.call('cabinet.setTable', { cabinetId: id, template: 'rhs-60x30' });
    expect(t().profile).toMatch(/^Jekl 60 × 30/);
    const host = { board: [id, t().top.boardId] };
    for (const [template, u, v] of [
      ['grommet', 1400, 650],
      ['powerBlock', 800, 650],
      ['deskDrawer', 400, 260],
    ] as const) {
      c.ai.call('item.place', { template, mount: { kind: 'face', host, u, v } });
    }
    expect(t().items.map((a) => a.template)).toEqual(['grommet', 'powerBlock', 'deskDrawer']);
    expect(t().top.cutouts).toHaveLength(2);
    // J3: průchodka u hrany desky výřezem přesahuje – AI dostane chybu, nic nevznikne.
    const edge = { kind: 'face', host, u: 1590, v: 400 };
    expect(() => c.ai.call('item.place', { template: 'grommet', mount: edge })).toThrow(/mimo plochu/);
    const items = c.ai.call<{ items: { cutouts?: unknown[] }[] }>('item.list', {}).items;
    expect(items.filter((x) => x.cutouts?.length)).toHaveLength(2);
    type Row = { name: string; count: number };
    const [list] = c.ai.call<{ parts: Row[]; fittings: Row[] }[]>('cabinet.parts', { cabinetId: id });
    expect(must(must(list).parts.find((r) => r.name === 'noha')).count).toBe(4);
    expect(must(list).fittings.map((r) => r.name)).toContain('Průchodka kabelů ø 60 mm');
  });
});
