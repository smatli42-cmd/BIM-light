// Výpis oken a výpis dveří s obrázkem prvku (pokyn uživatele 2026-12-26, akceptační list 1, 2, 4, 6, 7). Vše na
// ukázce vypis-oken; data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { panel, split } from '../panel-grid/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { schedulePicture } from '../sheet/schedule-picture.ts';
import { fixture } from '../testing/fixture.ts';
import { doorPassage, frameSize } from '../window/describe.ts';
import { viewedType, viewRings } from '../window/outline.ts';
import { computeSchedule, SCHEDULE_SOURCE_DEFS } from './compute.ts';
import { scheduleToCsv } from './csv.ts';
import { DEFAULT_SCHEDULES, DOORS_SCHEDULE, WINDOWS_SCHEDULE } from './defaults.ts';
import type { ScheduleDef, SchedulePicture } from './types.ts';

const T = 'vypis-oken';
const m = buildSample(findSample('vypis-oken')!, sequentialIds());
const table = (def: ScheduleDef) => computeSchedule(m, def);
const items = (def: ScheduleDef) => table(def).rows.filter((r) => r.kind === 'item');
const withPicture = (def: ScheduleDef, p: Partial<SchedulePicture>): ScheduleDef => ({
  ...def,
  picture: { ...def.picture!, ...p },
});
/** Obrázek prvku, jehož typ vznikl ze šablony. */
const elementOf = (template: string, mirror = false): string =>
  Object.values(m.openings).find(
    (o) => o.fill && o.fill.mirror === mirror && m.windowTypes[o.fill.typeId]?.library?.itemId === template,
  )!.id;
const pictureOf = (def: ScheduleDef, template: string, mirror = false) =>
  schedulePicture(m, def, elementOf(template, mirror))!;
const lines = (ps: readonly Primitive[], role: string) =>
  ps.filter((p) => p.kind === 'line' && p.source.role === role);
const texts = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'text' ? [p.text] : []));

describe('vypis-oken 1: dva výpisy', () => {
  it(`${T} 1: nový projekt má Výpis oken a Výpis dveří, společný výpis už ne; střešní okna zůstávají`, () => {
    const names = DEFAULT_SCHEDULES.map((d) => d.name);
    expect(names).toEqual(expect.arrayContaining(['Výpis oken', 'Výpis dveří', 'Výpis střešních oken']));
    expect(names).not.toContain('Výpis oken a dveří');
  });

  it(`${T} 1: okna i s balkonovými dveřmi a HS portálem (až za okny), dveře zvlášť`, () => {
    const marks = items(WINDOWS_SCHEDULE).map((r) => r.cells['mark']);
    expect(marks).toEqual(['O1', 'O1', 'O2', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'O7', 'D1', 'D2']);
    const doors = items(DOORS_SCHEDULE);
    expect(doors.map((r) => r.cells['type'])).not.toContain('Dveře balkonové');
    expect(new Set(doors.map((r) => r.cells['mark'])).size).toBe(7);
  });

  it(`${T} 1: vlastní sloupce – dveře průchod, zárubeň, práh, požár a kování; okna parapet, zasklení, Uw`, () => {
    const [door] = items(DOORS_SCHEDULE).filter((r) => r.cells['type'] === 'Dveře jednokřídlé');
    expect(door?.cells).toMatchObject({
      hand: 'L',
      count: 2,
      passage: 800,
      doorFrame: 'ocel, 50 × 100',
      threshold: 'bez prahu',
      fire: 'EI 30 DP3',
    });
    expect(String(door?.cells['hardware'])).toContain('klika');
    const [win] = items(WINDOWS_SCHEDULE);
    expect(win?.cells).toMatchObject({
      sill: 900,
      glazing: 'izolační trojsklo',
      operation: 'otvíravě-sklopné',
    });
    expect(win?.cells).not.toHaveProperty('passage');
  });

  it(`${T} 1: průchod dveří s bočním světlíkem je jen šířka křídla`, () => {
    const row = items(DOORS_SCHEDULE).find((r) => r.cells['type'] === 'Dveře s bočním světlíkem');
    expect(Number(row?.cells['passage'])).toBeLessThan(950);
    expect(Number(row?.cells['passage'])).toBeGreaterThan(700);
    // Ani sklopný nadsvětlík a otevíravý boční díl se nepočítají – projde se jen dveřním křídlem.
    const door = m.windowTypes[m.openings[elementOf('dvere-1k')]!.fill!.typeId]!;
    const leaf = split('cols', [panel('door'), panel('turn')], [900, null]);
    const wide = {
      ...door,
      width: 1500,
      height: 2600,
      grid: split('rows', [panel('tilt'), leaf], [500, null]),
    };
    expect(doorPassage(1500, wide)).toBeLessThan(900);
  });
});

describe('vypis-oken 2, 4: obrázek, kóty a měřítko', () => {
  it(`${T} 2: jeden přepínač obrázek zapne a vypne; CSV je v obou případech stejné`, () => {
    const off = withPicture(WINDOWS_SCHEDULE, { on: false });
    expect(table(WINDOWS_SCHEDULE).picture).toBe('Schéma (zvenku)');
    expect(table(off).picture).toBeUndefined();
    expect(items(off).every((r) => r.pictureOf === undefined)).toBe(true);
    expect(schedulePicture(m, off, elementOf('okno-1k'))).toBeNull();
    const csv = scheduleToCsv(table(DOORS_SCHEDULE));
    expect(csv).toBe(scheduleToCsv(table(withPicture(DOORS_SCHEDULE, { on: false }))));
    expect(csv).not.toMatch(/Schéma|@/);
  });

  it(`${T} 2: obrysy jsou tytéž jako v pohledu na okno a čáry nesou pero z funkce grafiky`, () => {
    const def = withPicture(WINDOWS_SCHEDULE, { side: 'open', dims: 'none' });
    const id = elementOf('okno-3d');
    const o = m.openings[id]!;
    const rings = viewRings(viewedType(m.windowTypes[o.fill!.typeId]!, o.fill!.mirror, o.width, o.height));
    const drawn = lines(schedulePicture(m, def, id)!.primitives, 'rám');
    expect(drawn).toHaveLength(rings.length);
    const width = (ps: readonly { x: number }[]) =>
      Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x));
    drawn.forEach(
      (p, i) => p.kind === 'line' && expect(width(p.points) * 50).toBeCloseTo(width(rings[i]!), 3),
    );
    const pens = new Set(drawn.map((p) => (p.kind === 'line' ? p.stroke.pen : 0)));
    expect(pens.size).toBe(1);
    // Jiné pero ve stylu = jiné pero v obrázku.
    const style = Object.values(m.display.styles).find((s) => s.detail === 'medium')!;
    const thick = {
      ...m,
      display: { ...m.display, baseGraphics: { ...m.display.baseGraphics, projectionPen: 6 } },
    } as Model;
    expect(style.detail).toBe('medium');
    const again = lines(schedulePicture(thick, def, id)!.primitives, 'rám')[0];
    expect(again?.kind === 'line' && again.stroke.pen).not.toBe([...pens][0]);
  });

  it(`${T} 2: kóty otvor / rám / obojí / bez`, () => {
    const t = m.windowTypes[m.openings[elementOf('okno-1k')]!.fill!.typeId]!;
    const f = frameSize(t);
    const of = (dims: string) =>
      texts(pictureOf(withPicture(WINDOWS_SCHEDULE, { dims }), 'okno-1k').primitives).map((s) =>
        Number(s.replace(/\s/g, '')),
      );
    expect(of('opening').sort()).toEqual([t.height, t.width].sort());
    expect(of('frame').sort()).toEqual([f.height, f.width].sort());
    expect(of('both')).toHaveLength(4);
    expect(of('none')).toEqual([]);
  });

  it(`${T} 4: měřítko platí pro celý výpis – rám 900 × 1200 je v 1:50 18 × 24 mm, v 1:25 dvojnásobek`, () => {
    const size = (scale: number, template: string) => {
      const p = pictureOf(withPicture(WINDOWS_SCHEDULE, { scale, dims: 'none' }), template);
      return [p.w, p.h].map((v) => Math.round(v * 100) / 100);
    };
    expect(size(50, 'okno-1k')).toEqual([18, 24]);
    expect(size(25, 'okno-1k')).toEqual([36, 48]);
    expect(size(50, 'hs-portal')).toEqual([60, 45]);
  });
});

describe('vypis-oken 6: obrázek odpovídá skutečnosti', () => {
  const plain = withPicture(WINDOWS_SCHEDULE, { dims: 'none' });
  const doors = withPicture(DOORS_SCHEDULE, { dims: 'none' });

  it(`${T} 6: zrcadlené šikmé okno má vlastní řádek a zrcadlový obrázek`, () => {
    const rows = items(WINDOWS_SCHEDULE).filter((r) => r.cells['mark'] === 'O7');
    expect(rows.map((r) => r.cells['count'])).toEqual([1, 1]);
    const outline = (mirror: boolean) => {
      const p = lines(pictureOf(plain, 'okno-sikme', mirror).primitives, 'rám')[0];
      return p?.kind === 'line' ? p.points : [];
    };
    const height = (pts: readonly { x: number; y: number }[], x: number) =>
      Math.max(...pts.filter((p) => Math.abs(p.x - x) < 1).map((p) => p.y));
    const [a, b] = [outline(false), outline(true)];
    expect(Math.sign(height(a, 0.4) - height(a, 23.6))).toBe(-Math.sign(height(b, 0.4) - height(b, 23.6)));
  });

  it(`${T} 6: zrcadlené pevné okno vypadá stejně, zůstává s ostatními na jednom řádku`, () => {
    const id = elementOf('okno-kulate');
    const o = m.openings[id]!;
    const copy = { ...o, id: 'kopie', fill: { ...o.fill!, mirror: true } };
    const model = { ...m, openings: { ...m.openings, kopie: copy } } as Model;
    const count = (x: Model) =>
      computeSchedule(x, WINDOWS_SCHEDULE)
        .rows.filter((r) => r.cells['mark'] === 'O6')
        .map((r) => r.cells['count']);
    expect(count(m)).toHaveLength(1);
    expect(count(model)).toEqual([Number(count(m)[0]) + 1]);
  });

  it(`${T} 6: kulaté a obloukové okno mají oblý obrys, trojdílné tři křídla pod nadsvětlíkem`, () => {
    for (const key of ['okno-kulate', 'okno-oblouk']) {
      const p = lines(pictureOf(plain, key).primitives, 'rám')[0];
      expect(p?.kind === 'line' && p.points.length).toBeGreaterThan(12);
    }
    expect(lines(pictureOf(plain, 'okno-3d').primitives, 'rám').length).toBeGreaterThan(8);
  });

  it(`${T} 6: značka otevírání u oken, dveří i posuvu; pevné okno ji nemá`, () => {
    const marks = (def: ScheduleDef, key: string) => lines(pictureOf(def, key).primitives, 'otvírání').length;
    expect(marks(plain, 'okno-1k')).toBeGreaterThan(0);
    expect(marks(plain, 'hs-portal')).toBeGreaterThan(0);
    expect(marks(doors, 'dvere-svetlik')).toBeGreaterThan(0);
    expect(marks(doors, 'dvere-posuvne')).toBeGreaterThan(0);
    expect(marks(plain, 'okno-kulate')).toBe(0);
  });

  it(`${T} 6: levé dveře mají ze strany otevírání závěsy vlevo, z druhé strany vpravo`, () => {
    // Čáry otevírání vycházejí z rohů u závěsů: tam jsou dva konce, na straně kliky jeden vrchol.
    const hinges = (side: string) => {
      const p = pictureOf(withPicture(doors, { side }), 'dvere-1k');
      const xs = lines(p.primitives, 'otvírání').flatMap((l) =>
        l.kind === 'line' ? [l.points[0]!.x, l.points.at(-1)!.x] : [],
      );
      const left = xs.filter((x) => x < p.w / 2).length;
      return left > xs.length / 2 ? 'vlevo' : 'vpravo';
    };
    expect(items(DOORS_SCHEDULE).find((r) => r.pictureOf === elementOf('dvere-1k'))?.cells['hand']).toBe('L');
    expect([hinges('open'), hinges('back')]).toEqual(['vlevo', 'vpravo']);
  });
});

describe('vypis-oken 7: obrázek je vlastnost zdroje výkazu', () => {
  it(`${T} 7: umí ho okna, dveře, střešní okna a zařizovací předměty; ostatní zdroje ho odmítnou`, () => {
    const able = Object.entries(SCHEDULE_SOURCE_DEFS).flatMap(([k, d]) => (d.picture ? [k] : []));
    expect(able).toEqual(['windows', 'doors', 'roof-windows', 'sanitary']);
    const { editor } = fixture();
    const set = (scheduleId: string, picture: object) =>
      editor.execute('schedule.update', { scheduleId, picture });
    expect(set('schedule-walls', { on: true }).ok).toBe(false);
    expect(set('schedule-windows', { side: 'shora' }).ok).toBe(false);
    expect(set('schedule-windows', { dims: 'křídlo' }).ok).toBe(false);
    expect(set('schedule-windows', { scale: 2 }).ok).toBe(false);
    expect(set('schedule-windows', { scale: 25, dims: 'both' }).ok).toBe(true);
    expect(editor.model.schedules['schedule-windows']?.picture).toEqual({
      on: true,
      scale: 25,
      dims: 'both',
      side: 'back',
    });
  });
});
