// Stůl na míru a doplňky (navrh-atyp-nabytek-2 kap. 5 A4, příklady 1–5; Rozhodl Code docs/STAV-nabytek-atyp.md A4).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetParts } from './parts.ts';
import { itemSolids } from '../item/solids.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A4';

function table(extra: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.createTable', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
    ...extra,
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const top = () => c().boards.find((b) => b.gen === 'table:top')!;
  /** Doplněk = předmět na desce (J3): střed (u, v) v soustavě desky. */
  const add = (template: string, u: number, v: number) =>
    f.run('item.place', { template, mount: { kind: 'face', host: { board: [id, top().id] }, u, v } })[0]!;
  const parts = () => c().profileParts ?? [];
  return { f, id: id as string, c, top, parts, add };
}

const profName = (f: ReturnType<typeof fixture>, id: string) => f.model.profiles[id]?.name;

describe(`${P} – stůl s rámem z jeklu`, () => {
  it(`${P} 1: 1 600 × 800 × 750, rám z jeklu 40 × 40 – deska a 4 nohy + 4 luby z profilu`, () => {
    const { f, c, top, parts } = table();
    expect(c().kind).toBe('table');
    expect([top().length, top().width, top().z + top().thickness]).toEqual([1600, 800, 750]);
    expect(parts().filter((p) => p.name === 'noha')).toHaveLength(4);
    expect(parts().filter((p) => p.name.startsWith('lub'))).toHaveLength(4);
    expect(parts().every((p) => profName(f, p.profileId) === 'Jekl 40 × 40 × 2')).toBe(true);
    const leg = parts().find((p) => p.gen === 'table:leg:fl')!;
    expect(leg.path.map((q) => q.z)).toEqual([0, 725]);
    expect([leg.path[0]!.x, leg.path[0]!.y]).toEqual([70, 70]);
  });

  it(`${P} 1: změna profilu na 60 × 30 platí pro celou podnož`, () => {
    const { f, id, parts } = table();
    f.run('cabinet.setTable', { cabinetId: id, template: 'rhs-60x30' });
    expect(parts()).toHaveLength(8);
    expect(parts().every((p) => profName(f, p.profileId)?.startsWith('Jekl 60 × 30'))).toBe(true);
  });
});

describe(`${P} – kulatý stůl`, () => {
  it(`${P} 2: ø 1 200 s centrální nohou – deska z obrysu kruhu, sloup z trubky ø 80, patka z obrysu`, () => {
    const { f, c, top, parts } = table({
      shape: 'round',
      base: 'pedestal',
      width: 1200,
      template: 'tube-80x3',
    });
    expect([top().length, top().width]).toEqual([1200, 1200]);
    expect(top().outline?.bulges).toEqual([1, 1]);
    const col = parts().find((p) => p.gen === 'table:column')!;
    expect(profName(f, col.profileId)).toBe('Trubka ø 80 × 3');
    expect([col.path[0]!.x, col.path[0]!.y]).toEqual([600, 600]);
    const foot = c().boards.find((b) => b.gen === 'table:foot')!;
    expect(foot.role).toBe('base');
    expect(foot.outline?.bulges).toEqual([1, 1]);
    expect(f.model.materials[c().roles.base.materialId as string]?.name).toBe('Ocel');
  });
});

describe(`${P} – deska a podnož`, () => {
  it(`${P} 3: tah hrany desky přizpůsobí podnož, zamčená noha zůstane`, () => {
    const { f, id, top, parts } = table();
    const fl = parts().find((p) => p.gen === 'table:leg:fl')!;
    const moved = fl.path.map((q) => ({ ...q, x: q.x + 30 }));
    f.run('cabinet.setProfilePart', { cabinetId: id, partId: fl.id, path: moved });
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId: top().id, edge: 'x1', value: 1800 });
    expect(top().length).toBe(1800);
    expect(top().locked).toBeFalsy();
    const fr = parts().find((p) => p.gen === 'table:leg:fr')!;
    expect(fr.path[0]!.x).toBe(1800 - 70);
    const rail = parts().find((p) => p.gen === 'table:rail:front')!;
    expect(rail.path[1]!.x).toBe(1800 - 90);
    const lockedLeg = parts().find((p) => p.gen === 'table:leg:fl')!;
    expect(lockedLeg.locked).toBe(true);
    expect(lockedLeg.path[0]!.x).toBe(100);
  });

  it(`${P} 3: smazaná noha při přestavbě znovu nevznikne`, () => {
    const { f, id, parts } = table({ base: 'legs' });
    const br = parts().find((p) => p.gen === 'table:leg:br')!;
    f.run('cabinet.deleteProfilePart', { cabinetId: id, partId: br.id });
    f.run('cabinet.setTable', { cabinetId: id, height: 720 });
    expect(parts().map((p) => p.gen)).not.toContain('table:leg:br');
    expect(parts()).toHaveLength(3);
  });
});

describe(`${P} – doplňky`, () => {
  it(`${P} 4: průchodka ø 60 klikem na desku, blok zásuvek 3× 230 V + 2× USB, zásuvka 500 × 400`, () => {
    const { f, c, top, add } = table();
    add('grommet', 1400, 650);
    const pb = add('powerBlock', 800, 650);
    const dr = add('deskDrawer', 400, 260);
    const cuts = top().cutouts ?? [];
    expect(cuts.find((x) => x.shape === 'circle')).toMatchObject({ x: 1400, y: 650, width: 60 });
    expect(cuts.filter((x) => x.shape === 'rect')).toHaveLength(1);
    // Tělesa bloku a zásuvky dává předmět (J3), ne skříň.
    expect([pb, dr].every((i) => itemSolids(f.model, f.model.items[i]!).length > 0)).toBe(true);
    const rows = cabinetFittings(c(), f.model).map((r) => r.name);
    expect(rows).toContain('Průchodka kabelů ø 60 mm');
    expect(rows.some((r) => r.includes('3× 230 V + 2× USB'))).toBe(true);
    expect(rows).toContain('Zásuvka pod deskou 500 × 400 mm');
  });

  it(`${P} 4: doplněk mimo desku hlásí chybu; výřez drží i po změně stolu`, () => {
    const { f, id, top, add } = table();
    expect(() => add('grommet', 1590, 400)).toThrow(/mimo plochu/);
    add('grommet', 1400, 650);
    f.run('cabinet.setTable', { cabinetId: id, template: 'rhs-60x30' });
    expect(top().cutouts?.length).toBe(1);
  });
});

describe(`${P} – výpis`, () => {
  it(`${P} 5: výpis – deska, nohy a luby s profilem, délkou a počtem`, () => {
    const { f, c } = table();
    const rows = cabinetParts(f.model, c());
    expect(rows.find((r) => r.name === 'deska stolu')).toMatchObject({ length: 1600, width: 800, count: 1 });
    expect(rows.find((r) => r.name === 'noha')).toMatchObject({ length: 725, count: 4 });
    expect(rows.find((r) => r.name === 'lub podélný')).toMatchObject({ length: 1420, count: 2 });
    expect(rows.find((r) => r.name === 'lub příčný')).toMatchObject({ length: 620, count: 2 });
    expect(rows.find((r) => r.name === 'noha')?.note).toContain('Jekl 40 × 40');
  });
});

describe(`${P} – výkres atypu stolu`, () => {
  it(`${P} 5: výkres atypu stolu – půdorys, pohled A a řez B, v pohledu deska i podnož`, () => {
    const { f, id, c } = table();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const r = c().drawing!;
    expect([r.planViewId, r.frontId, r.sectionId].every(Boolean)).toBe(true);
    const plan = drawView(f.model, r.planViewId!).primitives;
    expect(plan.some((p) => p.source.elementId === id)).toBe(true);
    const front = drawSection(f.model, r.frontId!).primitives;
    expect(front.filter((p) => p.source.elementId === id).length).toBeGreaterThan(4);
  });
});

describe(`${P} – kontrola rozdílu`, () => {
  it(`${P} 3: tah levé hrany posune počátek stolu, zamčená noha zůstane v půdorysu`, () => {
    const { f, id, c, top, parts } = table();
    const fl = parts().find((p) => p.gen === 'table:leg:fl')!;
    const moved = fl.path.map((q) => ({ ...q, x: q.x + 30 }));
    f.run('cabinet.setProfilePart', { cabinetId: id, partId: fl.id, path: moved });
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId: top().id, edge: 'x0', value: -200 });
    expect([c().position.x, top().length]).toEqual([-200, 1800]);
    const leg = parts().find((p) => p.gen === 'table:leg:fl')!;
    expect(leg.locked).toBe(true);
    expect(leg.path[0]!.x).toBe(300);
  });

  // Změněno v J3 (Rozhodl Code J3 3, J1 bod 5): zmenšení stolu se neodmítne, doplněk se uvolní s hláškou.
  it(`${P} 4 (J3): zmenšení stolu, po kterém by doplněk vyšel mimo desku, ho uvolní s hláškou`, () => {
    const { f, id, c, top, add } = table();
    const g = add('grommet', 1400, 650);
    const r = f.editor.execute('cabinet.setTable', { cabinetId: id, width: 1200 });
    expect(r.ok && r.notes?.join(' ')).toMatch(/zůstal volně/);
    expect(c().table?.width).toBe(1200);
    expect(f.model.items[g]!.mount?.kind ?? 'free').toBe('free');
    expect(top().cutouts ?? []).toHaveLength(0);
  });

  it(`${P} 1: příkazy korpusu skříně stůl odmítnou; nová tloušťka desky přestaví stůl`, () => {
    const { f, id, c, top } = table();
    expect(() => f.run('cabinet.setCorpus', { cabinetId: id, width: 900 })).toThrow(/cabinet.setTable/);
    expect(() => f.run('cabinet.fitFillers', { cabinetId: id })).toThrow(/cabinet.setTable/);
    f.run('cabinet.setRole', { cabinetId: id, role: 'tableTop', thickness: 30 });
    expect([top().thickness, top().z + top().thickness]).toEqual([30, 750]);
    expect(c().table?.height).toBe(750);
  });
});
