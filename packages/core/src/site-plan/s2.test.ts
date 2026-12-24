// Situace S2 (docs/navrh-situace.md kap. 8, příklady 1 až 6): předvolby C.1 až C.3, odstupy po posunu domu, tabulka
// pozemků bez vlastníků, legenda podle viditelných podkladů a uvedení zdroje, které nejde ztratit.
import { beforeEach, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { scheduleTable } from '../schedule/table.ts';
import { composeSheet } from '../sheet/compose.ts';
import { allWalls } from '../wall/index.ts';
import { drawView } from '../view/draw-view.ts';
import { viewBackdrops } from './backdrops.ts';
import { SITE_ROLE } from './corner.ts';
import { siteCredit } from './credit.ts';
import { siteNumbers } from './draw.ts';
import { siteHouse } from './house.ts';
import { siteLegend } from './legend.ts';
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
const draw = (preset: string) => drawView(e.model, view(preset).id).primitives;
const roles = (list: readonly Primitive[]) => new Set(list.map((p) => p.source.role));
const legend = (preset: string) => siteLegend(e.model, view(preset)).map((r) => r.label);
const texts = (list: readonly Primitive[], role: string) =>
  list.flatMap((p) => (p.kind === 'text' && p.source.role === role ? [p.text] : []));
const hide = (preset: string, id: string) =>
  run('situace.setBackdrops', { viewId: view(preset).id, backdrops: [{ id, visible: false }] });
const plots = () =>
  scheduleTable(e.model, Object.values(e.model.schedules).find((s) => s.source === 'plots')!.id)!.rows;
const sheet = (number: string) => {
  const s = Object.values(e.model.sheets).find((x) => x.number === number)!;
  return { s, out: composeSheet(e.model, s.id)! };
};

describe(`${T} 1 a 2: předvolby výkresů`, () => {
  it('C.2 je 1 : 500: katastrální mapa v čarách se značkami, barvy pozemků a legenda, žádný obrázek', () => {
    expect(view('c2').scale).toBe(500);
    const list = draw('c2');
    expect(list.some((p) => p.kind === 'image')).toBe(false);
    for (const role of ['katastrální mapa', 'značka katastru', 'plocha pozemku', 'hranice parcely'])
      expect(roles(list).has(role), role).toBe(true);
    expect(legend('c2')).toEqual([
      'řešený pozemek',
      'navrhovaná stavba SO 01',
      'dotčený pozemek',
      'sousední pozemek',
      'hranice parcel',
    ]);
  });

  it('C.1 je topografická mapa 1 : 2000, C.3 parcely a vrstevnice 1 : 200', () => {
    expect([view('c1').scale, view('c3').scale]).toEqual([2000, 200]);
    const images = draw('c1').filter((p) => p.kind === 'image');
    expect(images.map((p) => p.source.role)).toEqual(['topografická mapa']);
    expect(roles(draw('c1')).has('hranice parcely')).toBe(true); // jen obrys řešeného pozemku
    expect(texts(draw('c1'), SITE_ROLE.number)).toEqual([]);
    expect(roles(draw('c3')).has('vrstevnice')).toBe(true);
    expect(texts(draw('c3'), SITE_ROLE.number)).toContain('2281/99');
    expect(legend('c3')).toContain('vrstevnice po 0,5 m');
  });

  it('předvolba jde použít na hotový pohled, posunuté číslo i ostatní úpravy zůstanou a jde vrátit', () => {
    const v = view('c3');
    const parcel = e.model.site!.parcels.find((p) => p.number === '2281/1')!;
    run('situace.moveNumber', { viewId: v.id, parcelId: parcel.id, at: { x: 0, y: 0 } });
    const before = e.model;
    run('situace.applyPreset', { viewId: v.id, preset: 'c2' });
    const next = e.model.views[v.id]!;
    expect(next).toMatchObject({ scale: 500, sitePlan: { preset: 'c2' } });
    expect(Object.keys(next.sitePlan!.numbers)).toEqual([parcel.id]);
    expect(next.local.items).not.toHaveProperty('site.contour');
    e.undo();
    expect(e.model).toEqual(before);
  });

  it('co výkresu chybí, předvolba jen vypíše a nic nestahuje', () => {
    run('site.removeBackdrop', { backdropId: 'cadastre' });
    const r = run('situace.applyPreset', { viewId: view('c2').id, preset: 'c2' });
    expect(r.notes?.join(' ')).toMatch(/C\.2 chybí: katastrální mapa/);
  });

  it('6: v území jen s obrázkem katastrální mapy ho C.2 zapne a čísla nekreslí dvakrát', () => {
    run('site.removeBackdrop', { backdropId: 'cadastre' });
    const { box, data } = e.model.site!.images[0]!;
    const image = { box, data, kind: 'cadastre', origin: 'cuzk', fetched: '2026-12-24' };
    run('site.addBackdrop', { image });
    const r = run('situace.applyPreset', { viewId: view('c2').id, preset: 'c2' });
    expect(r.notes ?? []).toEqual([]);
    expect(draw('c2').filter((p) => p.kind === 'image').map((p) => p.source.role)).toEqual(['obrázek katastrální mapy']); // prettier-ignore
    expect(texts(draw('c2'), SITE_ROLE.number)).toEqual([]);
    expect(siteCredit(e.model, view('c2'))).toContain('katastrální mapa');
  });
});

describe(`${T} 3: odstupy od hranic`, () => {
  it('posun domu o 0,5 m přepíše kótu ve výkresu i v dotazu', () => {
    const before = setbacks(e.model).list.map((s) => s.distance);
    const shown = texts(draw('c3'), 'odstup od hranice');
    expect(shown).toEqual(expect.arrayContaining(['8,69', '11,70']));
    run('wall.move', { wallIds: allWalls(e.model).map((w) => w.id), vector: { x: 500, y: 0 } });
    const after = setbacks(e.model).list.map((s) => s.distance);
    // Kolmo k ulici je osa x domu: jeden odstup vzroste a protější klesne o 0,5 m.
    const step = after.map((d, i) => Math.round((d - before[i]!) / 10) * 10);
    expect(step.filter((d) => d !== 0).sort((a, b) => a - b)).toEqual([-500, 500]);
    expect(texts(draw('c3'), 'odstup od hranice')).toEqual(expect.arrayContaining(['9,19', '11,20']));
  });

  it('bez řešeného pozemku kóty nejsou', () => {
    const ids = e.model.site!.parcels.map((p) => p.id);
    run('site.setParcelRole', { parcelIds: ids, role: null });
    expect(setbacks(e.model).list).toEqual([]);
  });
});

describe(`${T} 4: tabulka pozemků`, () => {
  it('výměra a druh z katastru, čím je dotčená, vlastník ve výchozích sloupcích není', () => {
    expect(plots().map((r) => r.cells['relation'])).toEqual(['řešený', 'dotčený', 'sousední', 'okolí', 'okolí', 'okolí']); // prettier-ignore
    expect(plots()[1]!.cells).toMatchObject({
      number: '4117',
      area: 11_606,
      land: 'ostatní plocha, ostatní komunikace',
      effect: 'sjezd, přípojky',
    });
    expect(plots()[2]!.cells['effect']).toMatch(/^společná hranice \d+ m$/);
    expect(plots()[3]!.cells['effect']).toBe('přes ulici');
    expect(plots()[0]!.cells).not.toHaveProperty('owner');
  });

  it('vlastník je prázdný, dokud ho uživatel nenapíše; nové stažení ho nepřepíše ani nepřinese', () => {
    const def = Object.values(e.model.schedules).find((s) => s.source === 'plots')!;
    run('schedule.update', { scheduleId: def.id, fields: [...def.fields, 'owner'] });
    expect(plots().map((r) => r.cells['owner'])).toEqual(['', '', '', '', '', '']);
    const own = e.model.site!.parcels.find((p) => p.number === '2281/99')!;
    run('site.updateParcel', { parcelId: own.id, owner: 'Jan Vzor' });
    expect(plots()[0]!.cells['owner']).toBe('Jan Vzor');
    const { id: _i, owner: _o, role: _r, ...fresh } = e.model.site!.parcels.find((p) => p.id === own.id)!;
    run('site.setParcels', { parcels: [fresh] });
    expect(plots()[0]!.cells['owner']).toBe('Jan Vzor');
    const r = e.execute('site.setParcels', { parcels: [{ ...fresh, owner: 'Cizí Jméno' }] });
    expect(r.ok).toBe(false);
  });
});

describe(`${T} 5: legenda a uvedení zdroje`, () => {
  it('vypnuté vrstevnice zmizí z kresby i z legendy na výkrese', () => {
    const labels = () => texts(sheet('C.3').out.drawings[1]!.content!.primitives, 'scheduleText');
    expect(labels()).toContain('vrstevnice po 0,5 m');
    hide('c3', 'contours');
    expect(roles(draw('c3')).has('vrstevnice')).toBe(false);
    expect(labels().some((t) => t.startsWith('vrstevnice'))).toBe(false);
  });

  it('zdroj je na výkrese právě jednou: v legendě, po jejím odebrání u pohledu', () => {
    const credits = () =>
      sheet('C.2').out.drawings.flatMap((d) => texts(d.content?.primitives ?? [], SITE_ROLE.credit));
    const text = 'Podklad: katastrální mapa, k. ú. Vinohrady, ČÚZK, 2026, CC BY 4.0, upraveno';
    expect(credits()).toEqual([text]);
    const { s } = sheet('C.2');
    run('sheet.removeDrawing', { sheetId: s.id, drawingId: s.drawings[1]!.id });
    expect(credits()).toEqual([text]);
  });

  it('žádný příkaz zdroj nevypne: jen skrytí samotného podkladu', () => {
    expect(siteCredit(e.model, view('c1'))).toBe('Podklad: ČÚZK, 2026, CC BY 4.0, upraveno');
    for (const b of viewBackdrops(e.model, view('c1'))) hide('c1', b.id);
    expect(siteCredit(e.model, view('c1'))).toBeNull();
  });
});

describe(`${T}: výkres a pohled`, () => {
  it('název ulice, která vede přes stavbu, stojí vedle ní, ne pod ní', () => {
    const house = siteHouse(e.model)!.box!;
    const names = draw('c3').flatMap((p) =>
      p.kind === 'text' && p.source.role === 'název ulice' ? [p] : [],
    );
    expect(names.map((n) => n.text)).toContain('Riegrovy sady');
    for (const n of names) {
      const far = Math.max(
        house.min.x - n.at.x,
        n.at.x - house.max.x,
        house.min.y - n.at.y,
        n.at.y - house.max.y,
      );
      expect(far).toBeGreaterThan(n.heightMm * 200);
    }
    // Název se vyhne číslu parcely, když je podél ulice jinde místo.
    const numbers = siteNumbers(e.model, view('c2')).shown.map((n) => n.at);
    const street = draw('c2').find((p) => p.kind === 'text' && p.text === 'Helénská');
    if (street?.kind !== 'text') throw new Error('chybí Helénská');
    for (const q of numbers)
      expect(Math.hypot(q.x - street.at.x, q.y - street.at.y)).toBeGreaterThan(3 * 500);
  });

  it('jiná předvolba na výkrese přeskládá list: formát, číslo, název, celé pole i legenda', () => {
    const { s } = sheet('C.2');
    run('sheet.delete', { sheetId: sheet('C.3').s.id });
    run('situace.applyPreset', { viewId: view('c2').id, preset: 'c3' });
    expect(e.model.sheets[s.id]).toMatchObject({ number: 'C.3', name: 'Koordinační situace', format: { key: 'A2' } }); // prettier-ignore
    const [map, box] = sheet('C.3').out.drawings;
    expect(map!.rect).toMatchObject({ x: 20, y: 10, w: 564, h: 400 });
    expect(box!.rect.x + box!.rect.w).toBeCloseTo(584, 6);
  });

  it('výkres má číslo podle předvolby, pohled přes celé pole a legendu na razítku', () => {
    expect(Object.values(e.model.sheets).map((s) => s.number)).toEqual(['C.1', 'C.2', 'C.3']);
    const [map, box] = sheet('C.2').out.drawings;
    expect(map!.rect).toMatchObject({ x: 20, y: 10, w: 390, h: 277 });
    expect(box!.rect.y).toBeCloseTo(sheet('C.1').out.drawings[1]!.rect.y, 6);
    // Druhý výkres téže předvolby číslo nedubluje.
    run('situace.createSheet', { viewId: view('c2').id });
    const numbers = Object.values(e.model.sheets).map((s) => s.number);
    expect(numbers.filter((n) => n === 'C.2')).toHaveLength(1);
  });

  it('pohled podle domu: dům rovně, podklady i severka natočené, střed výřezu zůstane', () => {
    const v = view('c3');
    run('situace.setFrame', { viewId: v.id, up: 'house' });
    const house = draw('c3').find((p) => p.kind === 'line' && p.source.role === 'stavba') as Extract<Primitive, { kind: 'line' }>; // prettier-ignore
    const [a, b] = house.points as [{ x: number; y: number }, { x: number; y: number }];
    expect(Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeLessThan(1);
    expect(setbacks(e.model).list.map((s) => s.distance)).toContain(8691);
    run('situace.setFrame', { viewId: v.id, up: 'north' });
    const crop = view('c3').crop!;
    expect(crop.min.x).toBeCloseTo(v.crop!.min.x, -2);
    expect(view('c3').sitePlan).not.toHaveProperty('up');
  });

  it('uložení a načtení projektu nic neztratí, poškozená mapa se odmítne', () => {
    const text = serializeProject(e.model);
    const back = parseProject(text);
    if (!back.ok) throw new Error(back.error);
    expect(back.model.site).toEqual(e.model.site);
    const broken = JSON.parse(text) as { site: { cadastre: { lines: unknown } } };
    broken.site.cadastre.lines = [[['x', 1]]];
    expect(parseProject(JSON.stringify(broken)).ok).toBe(false);
  });
});
