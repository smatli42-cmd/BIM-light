// Situace S2, krajní případy: uvedení zdroje, které nejde z výkresu ztratit, výřez zčásti bez digitální mapy, cizí
// parcela uvnitř pozemku a smazaný pohled (navrh-situace kap. 8, S2; pravidlo uvedení zdroje 6.7).
import { beforeEach, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { SITUACE_PHOTO } from '../samples/situace-photo.ts';
import { composeSheet } from '../sheet/compose.ts';
import { fixture } from '../testing/fixture.ts';
import { viewBackdrops } from './backdrops.ts';
import { SITE_ROLE } from './corner.ts';
import { toPlan } from './frame.ts';
import { siteHouse } from './house.ts';
import { setbacks } from './setbacks.ts';

const T = 'navrh-situace S2';
const base = buildSample(findSample('situace-vykresy')!, sequentialIds());
let e: Editor;
beforeEach(() => (e = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) })));

const run = (name: string, params: unknown) => {
  const r = e.execute(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return r;
};
const view = (preset: string) => Object.values(e.model.views).find((v) => v.sitePlan?.preset === preset)!;
const sheet = () => Object.values(e.model.sheets).find((x) => x.number === 'C.2')!;

describe(`${T}: uvedení zdroje nejde z výkresu ztratit`, () => {
  /** Zdroj v samotné mapě (ne v legendě). */
  const onMap = () =>
    composeSheet(e.model, sheet().id)!
      .drawings.filter((d) => d.drawing.source.kind === 'view')
      .flatMap((d) => d.content!.primitives)
      .some((p) => p.source.role === SITE_ROLE.credit && p.kind === 'text');

  it('mapa vložená znovu přes legendu si zdroj nese sama', () => {
    expect(onMap()).toBe(false);
    const [map] = sheet().drawings;
    run('sheet.removeDrawing', { sheetId: sheet().id, drawingId: map!.id });
    run('sheet.place', { sheetId: sheet().id, source: map!.source, at: map!.at });
    expect(onMap()).toBe(true);
  });

  it('legenda odsunutá mimo papír nebo pod razítko ho vrátí mapě', () => {
    const { id, at } = sheet().drawings[1]!;
    for (const to of [
      { x: at.x + 1000, y: at.y },
      { x: at.x, y: at.y - 20 },
    ]) {
      run('sheet.moveDrawing', { sheetId: sheet().id, drawingId: id, at: to });
      expect(onMap()).toBe(true);
    }
    run('sheet.moveDrawing', { sheetId: sheet().id, drawingId: id, at: { x: at.x, y: at.y + 10 } });
    expect(onMap()).toBe(false);
  });
});

describe(`${T} 6: výřez zčásti bez digitální mapy`, () => {
  const shown = () =>
    Object.fromEntries(viewBackdrops(e.model, view('c2')).map((b) => [b.id, b.visible] as const));
  const picture = () => {
    const box = base.site!.cadastre!.box;
    const areas = [
      { code: 1, name: 'Vzorov', digital: false },
      { code: 727164, name: 'Vinohrady', digital: true },
    ];
    const image = { kind: 'cadastre', box, data: SITUACE_PHOTO, origin: 'cuzk', fetched: '2026-12-24' };
    const r = run('site.addBackdrop', { image, areas, viewId: view('c2').id });
    run('situace.applyPreset', { viewId: view('c2').id, preset: 'c2' });
    return r.created![0]!;
  };

  it('předvolba nechá obrázek mapy zapnutý pod čarami a území si projekt pamatuje', () => {
    const id = picture();
    expect(shown()).toMatchObject({ [id]: true, cadastre: true, numbers: true });
    expect(e.model.site!.areas!.map((a) => a.name)).toContain('Vzorov');
  });

  it('kresba mapy z jiného místa se nepočítá: ve výřezu je jen obrázek', () => {
    const { fetched: _f, ...map } = e.model.site!.cadastre!;
    const far = { x0: map.box.x0 + 9000, y0: map.box.y0, x1: map.box.x1 + 9000, y1: map.box.y1 };
    run('site.setCadastre', { cadastre: { ...map, fetched: '2026-12-24', box: far } });
    const id = picture();
    expect(shown()).toMatchObject({ [id]: true, numbers: false });
  });
});

describe(`${T} 3: cizí parcela uvnitř řešeného pozemku`, () => {
  it('má k sobě odstup a stavba přes ni hranici přesahuje', () => {
    const own = e.model.site!.parcels.find((p) => p.role === 'subject')!;
    // Čtverec 2 × 2 m v S-JTSK; střed pozemku leží ve stavbě, u hranice je volno.
    const outer = own.rings[0]!;
    const center = outer.slice(0, 4).reduce(([a, b], [x, y]) => [a + x / 4, b + y / 4], [0, 0]);
    const withHole = (share: number) => {
      const [x, y] = [0, 1].map(
        (i) => center[i]! + ((outer[0]![i]! + outer[1]![i]!) / 2 - center[i]!) * share,
      ) as [number, number];
      const ring = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [x + a, y + b] as const); // prettier-ignore
      const parcels = e.model.site!.parcels.map((p) =>
        p.id === own.id ? { ...p, rings: [outer, ring] } : p,
      );
      return setbacks({ ...e.model, site: { ...e.model.site!, parcels } });
    };
    const before = setbacks(e.model);
    expect(before.crosses).toBe(false);
    expect(withHole(0).crosses).toBe(true);
    const near = withHole(0.75);
    expect(near.crosses).toBe(false);
    expect(near.list).not.toEqual(before.list);
  });
});

it(`${T}: se smazaným pohledem zanikne i jeho legenda`, () => {
  run('view.delete', { viewId: view('c2').id });
  const names = Object.values(e.model.schedules).map((s) => s.name);
  expect(names.filter((n) => n.startsWith('Legenda –'))).toHaveLength(2);
  expect(checkIntegrity(e.model).filter((i) => i.message.includes('výkaz'))).toEqual([]);
});

describe('zkušební stavby 6-6: odstup je opravdu nejkratší vzdálenost a jen u strany, kterou dům nepřekračuje', () => {
  /** Odstupy domu 9 × 7 m od pozemku zadaného rohy od pravého dolního rohu domu (mm, sever nahoře). */
  const withPlot = (corners: readonly (readonly [number, number])[]) => {
    const f = fixture();
    const [sw, se, ne, nw] = [vec(0, 0), vec(9000, 0), vec(9000, 7000), vec(0, 7000)];
    for (const [a, b] of [[sw, se], [se, ne], [ne, nw], [nw, sw]] as const) f.line(a, b); // prettier-ignore
    const g = f.model.project.georef;
    const pts = siteHouse(f.model, g)!.outlines.flat();
    const [x, y] = [Math.max(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y))];
    const zero = toPlan(g, [0, 0]);
    const ring = corners.map(
      ([dx, dy]) => [(x + dx - zero.x) / 1000, (y + dy - zero.y) / 1000] as [number, number],
    );
    const parcel = { ...base.site!.parcels.find((p) => p.role === 'subject')!, rings: [ring] };
    return setbacks({ ...f.model, site: { ...base.site!, parcels: [parcel] } });
  };

  it('kolmice z bližšího rohu domu šikmou stranu mine: platí vzdálenost k rohu pozemku, ne od vzdálenějšího rohu', () => {
    const plot = [[1000, -10_000], [1000, 40_000], [-60_000, 40_000], [-60_000, -28_300]] as const; // prettier-ignore
    const south = withPlot(plot).list.filter((s) => s.to.y < s.from.y - 5000);
    expect(south.map((s) => s.distance)).toEqual([10_050]);
  });

  it('strana, kterou dům překračuje, odstup nemá', () => {
    const plot = [[750, -10_500], [30_000, -10_500], [30_000, 14_000], [-15_000, 14_000]] as const; // prettier-ignore
    const { list, crosses } = withPlot(plot);
    expect(crosses).toBe(true);
    // Levý horní roh domu je uvnitř 1,26 m od hranice, levý dolní už za ní.
    expect(list.map((s) => s.distance)).toEqual([7000, 30_000]);
  });
});
