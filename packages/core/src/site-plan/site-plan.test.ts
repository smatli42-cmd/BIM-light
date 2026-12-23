// Situace S1 (docs/navrh-situace.md kap. 8, příklady 1 až 6 a 8): sever nahoře, čísla parcel, posun, velikost na papíře,
// podklady v jednom pohledu, uvedení zdroje, řešený a sousední pozemek.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { buildSample, findSample } from '../samples/index.ts';
import type { View } from '../view/types.ts';
import { drawView } from '../view/draw-view.ts';
import { viewBackdrops } from './backdrops.ts';
import { siteCredit } from './credit.ts';
import { SITE_ROLE } from './corner.ts';
import { siteNumbers } from './draw.ts';
import { toPlan } from './frame.ts';

const T = 'navrh-situace S1';
const base = buildSample(findSample('situace')!, sequentialIds());
let e: Editor;
beforeEach(() => (e = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) })));

const run = (name: string, params: unknown) => {
  const r = e.execute(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return r;
};
const viewOf = (m: Model): View => Object.values(m.views).find((v) => v.kind === 'site')!;
const view = () => viewOf(e.model);
const parcel = (n: string, m = e.model) => m.site!.parcels.find((p) => p.number === n)!;
const draw = (m = e.model, id = viewOf(m).id) => drawView(m, id).primitives;
const numberText = (n: string, m = e.model) =>
  draw(m).find((p) => p.kind === 'text' && p.text === n) as Extract<Primitive, { kind: 'text' }>;
const angle = (p: Extract<Primitive, { kind: 'line' }>) => {
  const [a, b] = p.points as [{ x: number; y: number }, { x: number; y: number }];
  return (((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) + 360) % 90; // prettier-ignore
};

describe(`${T} 1: pohled Situace`, () => {
  it('sever nahoře: snímek a parcely se neotáčejí, dům je otočený podle natočení projektu', () => {
    const house = () => draw().find((p) => p.kind === 'line' && p.source.role === 'stavba') as Extract<Primitive, { kind: 'line' }>; // prettier-ignore
    // Natočení 36,12° po směru hodin od severu.
    expect(angle(house())).toBeCloseTo(90 - 36.12, 1);
    const before = numberText('2268').at;
    run('project.setGeoreference', { ...e.model.project.georef, rotationDeg: 0 });
    expect(angle(house()) % 90).toBeCloseTo(0, 1);
    expect(numberText('2268').at).toEqual(before);
  });

  it('založí se u ±0,000 ve stylu Situace, který v přepínači sad není; druhý dostane volné jméno', () => {
    run('situace.create', {});
    const [a, b] = Object.values(e.model.views).filter((v) => v.kind === 'site');
    expect([a?.name, b?.name]).toEqual(['Situace', 'Situace (2)']);
    expect(a?.styleId).toBe(b?.styleId);
    expect(e.model.display.styles[a!.styleId]).toMatchObject({ name: 'Situace', hidden: true });
    expect(b?.scale).toBe(200);
  });

  it('smazání podlaží situaci s posunutými čísly nezahodí', () => {
    const [id] = run('storey.create', { name: 'Pokus', height: 3000, elevation: -3000 }).created;
    const m = { ...e.model, views: { ...e.model.views, [view().id]: { ...view(), storeyId: id! } } };
    e.load(m);
    run('storey.delete', { storeyId: id });
    expect(e.model.storeys[view().storeyId]).toBeDefined();
  });
});

describe(`${T} 2 a 4: čísla parcel`, () => {
  it('číslo leží na místě z katastru; parcela s místem mimo výřez ho má ve viditelné části', () => {
    const p = parcel('2268');
    expect(numberText('2268').at).toEqual(toPlan(e.model.project.georef, p.labelAt!));
    const { min, max } = view().crop!;
    const at = numberText('2281/1').at;
    expect(at.x > min.x && at.x < max.x && at.y > min.y && at.y < max.y).toBe(true);
  });

  it('při 1 : 200 i 1 : 1000 je číslo na papíře 2 mm, řešený pozemek 2,5 mm; velikost jde změnit', () => {
    expect(numberText('2281/1').heightMm).toBe(2);
    expect(numberText('2281/99').heightMm).toBe(2.5);
    run('view.setScale', { viewId: view().id, scale: 1000 });
    expect(numberText('2281/1').heightMm).toBe(2);
    run('display.setItems', { viewId: view().id, items: { 'site.number': { options: { size: 3 } } } });
    expect(numberText('2281/1').heightMm).toBe(3);
  });

  it('6.5: čísla, která by se kryla, se vynechají a program řekne která; řešený nikdy', () => {
    run('situace.setFrame', { viewId: view().id, frame: null, scale: 5000 });
    const { shown, dropped } = siteNumbers(e.model, view());
    expect(dropped.length).toBeGreaterThan(0);
    expect(shown.some((n) => n.parcel.number === '2281/99')).toBe(true);
    expect(shown.length + dropped.length).toBe(e.model.site!.parcels.length);
  });
});

describe(`${T} 3: posun čísla`, () => {
  const reopen = () => {
    const r = parseProject(serializeProject(e.model));
    if (!r.ok) throw new Error(r.error);
    return r.model;
  };

  it('posunuté číslo je po otevření projektu na novém místě, null ho vrátí', () => {
    const [id, before] = [parcel('2268').id, numberText('2268').at];
    const at = { x: before.x + 3000, y: before.y - 1500 };
    run('situace.moveNumber', { viewId: view().id, parcelId: id, at });
    const again = numberText('2268', reopen()).at;
    expect(Math.hypot(again.x - at.x, again.y - at.y)).toBeLessThan(10);
    run('situace.moveNumber', { viewId: view().id, parcelId: id, at: null });
    expect(numberText('2268').at).toEqual(before);
    e.undo();
    expect(numberText('2268').at).not.toEqual(before);
  });

  it('6.5: číslo mimo svou parcelu má odkazovou čáru do původního místa, uvnitř ne', () => {
    const [id, from] = [parcel('2267/1').id, numberText('2267/1').at];
    const leader = () => draw().find((p) => p.source.role === 'odkazová čára čísla');
    run('situace.moveNumber', { viewId: view().id, parcelId: id, at: { x: from.x + 200, y: from.y } });
    expect(leader()).toBeUndefined();
    run('situace.moveNumber', { viewId: view().id, parcelId: id, at: { x: from.x + 15_000, y: from.y } });
    expect(leader()).toMatchObject({ kind: 'line', points: [from, expect.anything()] });
  });

  it('6.3: po novém stažení zůstane posunuté číslo i označení', () => {
    const { id } = parcel('2268');
    run('situace.moveNumber', { viewId: view().id, parcelId: id, at: { x: 0, y: 0 } });
    const fresh = base.site!.parcels.map(({ id: _i, role: _r, ...p }) => ({ ...p, fetched: '2027-01-10' }));
    run('site.setParcels', { parcels: fresh.filter((p) => p.number !== '4117'), box: base.site!.parcelsBox });
    expect(parcel('2268')).toMatchObject({ id, fetched: '2027-01-10' });
    expect(view().sitePlan?.numbers[id]).toBeDefined();
    expect(parcel('2281/99').role).toBe('subject');
    expect(parcel('4117')).toBeUndefined();
  });
});

describe(`${T} 5: podklady v pohledu`, () => {
  it('snímek na 60 % pod parcelami: jiný pohled Situace se nezmění', () => {
    const photo = e.model.site!.images[0]!.id;
    const [other] = run('situace.create', {}).created;
    run('situace.setBackdrops', { viewId: other!, backdrops: [{ id: 'numbers' }, { id: 'boundaries' }, { id: photo, visible: true, strength: 100 }] }); // prettier-ignore
    const before = e.model.views[other!];
    run('situace.setBackdrops', { viewId: view().id, backdrops: [{ id: 'numbers' }, { id: 'boundaries' }, { id: photo, strength: 60 }] }); // prettier-ignore
    expect(e.model.views[other!]).toBe(before);
    const prims = draw();
    const at = prims.findIndex((p) => p.kind === 'image');
    expect(prims[at]).toMatchObject({ transparency: 40 });
    expect(at).toBeLessThan(prims.findIndex((p) => p.source.role === 'hranice parcely'));
  });

  it('nový snímek je v pohledu, ze kterého přišel, zapnutý; v jiném vypnutý', () => {
    const { box, data } = e.model.site!.images[0]!;
    const [other] = run('situace.create', {}).created;
    const [id] = run('site.addBackdrop', {
      viewId: other!,
      image: { box, data, fetched: '2026-12-23' },
    }).created;
    const state = (v: View) => viewBackdrops(e.model, v).find((b) => b.id === id)?.visible;
    expect(state(e.model.views[other!]!)).toBe(true);
    expect(state(view())).toBe(false);
  });

  it('STAV-situace / Rozhodl Code 5: ostřejší snímek přijde nad hrubší, hrubší pod něj; vždy pod parcely', () => {
    const { box, data } = e.model.site!.images[0]!;
    const [other] = run('situace.create', {}).created;
    const bigger = { ...box, x0: box.x0 - 400, y0: box.y0 - 400 };
    const add = (b: typeof box) =>
      run('site.addBackdrop', { viewId: other!, image: { box: b, data, fetched: '2026-12-23' } }).created[0]!;
    const rough = add(bigger);
    const sharp = add(box);
    const last = add({ ...bigger, x0: bigger.x0 - 400 });
    const ids = viewBackdrops(e.model, e.model.views[other!]!).filter((b) => b.visible).map((b) => b.id); // prettier-ignore
    expect(ids).toEqual(['numbers', 'boundaries', sharp, rough, last]);
  });

  it('návrh šablon a pohledů 3.4: zamčená situace úpravu odmítne', () => {
    const v = view();
    e = new Editor(
      { ...e.model, views: { ...e.model.views, [v.id]: { ...v, locked: true } } },
      { registry: createCoreRegistry(), newId: sequentialIds(9) },
    );
    const id = e.model.site!.parcels[0]!.id;
    expect(e.execute('situace.moveNumber', { viewId: v.id, parcelId: id, at: null }).ok).toBe(false);
    expect(e.execute('situace.setFrame', { viewId: v.id, frame: null, scale: 500 }).ok).toBe(false);
    expect(e.execute('situace.setBackdrops', { viewId: v.id, backdrops: [] }).ok).toBe(false);
  });

  it('6.3: vzdálený výřez se s prvním neslučuje, mezeru mezi nimi nikdo nestáhl', () => {
    const p = { number: '1', cadastre: 1, rings: [[[-740000, -1040000], [-739990, -1040000], [-739990, -1039990]]] }; // prettier-ignore
    const far = { x0: -740010, y0: -1040010, x1: -739900, y1: -1039900 };
    const count = e.model.site!.parcels.length;
    run('site.setParcels', { parcels: [p], box: far });
    expect(e.model.site!.parcelsBox).toEqual(far);
    expect(e.model.site!.parcels).toHaveLength(count + 1);
  });

  it('6.2: hranice pod snímkem nemají lem; nad ním ano', () => {
    const casing = () => draw().some((p) => p.source.role === 'lem hranice');
    expect(casing()).toBe(true);
    run('situace.setBackdrops', { viewId: view().id, backdrops: [{ id: e.model.site!.images[0]!.id, visible: false }] }); // prettier-ignore
    expect(casing()).toBe(false);
  });
});

describe(`${T} 6: uvedení zdroje`, () => {
  const credit = () => draw().find((p) => p.source.role === SITE_ROLE.credit);

  it('skládá se z viditelných podkladů a skrýt ho nejde', () => {
    expect(credit()).toMatchObject({ text: 'Podklad: ČÚZK, 2026, CC BY 4.0, upraveno' });
    const hide = Object.fromEntries(
      ['number', 'numberPad', 'boundary', 'north'].map((k) => [`site.${k}`, { visible: false }]),
    );
    run('display.setItems', { viewId: view().id, items: hide });
    expect(credit()).toMatchObject({ text: 'Podklad: ČÚZK, 2026, CC BY 4.0, upraveno' });
  });

  it('bez viditelných podkladů není co uvádět', () => {
    const all = viewBackdrops(e.model, view()).map((b) => ({ id: b.id, visible: false }));
    run('situace.setBackdrops', { viewId: view().id, backdrops: all });
    expect(siteCredit(e.model, view())).toBeNull();
    expect(credit()).toBeUndefined();
  });
});

describe(`${T} 8: řešený a sousední pozemek`, () => {
  it('hranice řešeného zčervená a sousední se nabídnou samy, označí je až uživatel', () => {
    const { id } = parcel('2281/99');
    const color = () => {
      const p = draw().find((x) => x.source.elementId === id && x.source.role === 'hranice parcely');
      return p?.kind === 'line' ? p.stroke.color : null;
    };
    run('site.setParcelRole', { parcelIds: [id], role: null });
    expect(color()).toBe('#1b2130');
    const r = run('site.setParcelRole', { parcelIds: [id], role: 'subject' });
    expect(color()).toBe('#c62828');
    // Pozemek leží u ulice Italské (4117) a z parku je vyříznutý (2281/1).
    const near = (r.output as { suggested: string[] }).suggested;
    const numbers = near.map((x) => e.model.site!.parcels.find((p) => p.id === x)!.number).sort();
    expect(numbers).toEqual(['2281/1', '4117']);
    expect(r.notes?.[0]).toMatch(/Společnou hranici mají: 2281\/1, 4117/);
    expect(parcel('4117').role).toBeUndefined();
  });
});
