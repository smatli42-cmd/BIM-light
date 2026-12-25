// Situace S3 (docs/navrh-situace.md kap. 8, příklady 1 až 5): sítě po druzích s upozorněním, které nejde vypnout, přípojky
// s délkou, ochranným pásmem a dotčenými pozemky, a co technická mapa vrací.
import { beforeEach, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { composeSheet } from '../sheet/compose.ts';
import { toBase64 } from '../terrain/base64.ts';
import { boxAround } from './sheets.ts';
import { siteCenter } from './house.ts';
import {
  fetchNetwork,
  fetchNetworkInfo,
  fetchNetworks,
  readNetworkInfo,
} from '../terrain/cuzk/technical-map.ts';
import { pngAlpha } from '../terrain/png.ts';
import { onePng } from '../terrain/testing-png.ts';
import type { NetworkLayer } from '../terrain/types.ts';
import { drawView } from '../view/draw-view.ts';
import { viewBackdrops } from './backdrops.ts';
import { zoneBand } from './draw-utilities.ts';
import { siteLegend } from './legend.ts';
import { networkLayersAt } from './network-at.ts';
import { crossings, suggestedAffected, utilityLength } from './utilities.ts';
import { bandHalf, zoneOf } from './zones.ts';

const text = (t: string) => Uint8Array.from([...unescape(encodeURIComponent(t))].map((c) => c.charCodeAt(0)));
const T = 'navrh-situace S3';
const DAY = '2026-12-25';
const base = buildSample(findSample('situace-vykresy')!, sequentialIds());
const CENTER = siteCenter(base)!;
const BOX = boxAround(CENTER, { width: 100, depth: 100 });
let e: Editor;
beforeEach(() => (e = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) })));

const run = (name: string, params: unknown) => {
  const r = e.execute(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return r;
};
const png = (w: number, h: number, on: (x: number, y: number) => boolean) =>
  `data:image/png;base64,${toBase64(onePng(w, h, on))}`;
const view = (preset = 'c3') => Object.values(e.model.views).find((v) => v.sitePlan?.preset === preset)!;
/** Vodorovná čára sítě přes střed výřezu 100 × 100 m. */
const addNetwork = (layer: NetworkLayer, preset = 'c3') =>
  run('site.addBackdrop', {
    viewId: view(preset).id,
    image: {
      box: BOX,
      data: png(100, 100, (_x, y) => y === 50),
      kind: 'network',
      layer,
      origin: 'cuzk',
      fetched: DAY,
    },
  }).created[0]!;
const setBackdrops = (backdrops: readonly object[]) =>
  run('situace.setBackdrops', { viewId: view().id, backdrops });
const texts = (list: readonly Primitive[]) => list.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const draw = (preset = 'c3') => drawView(e.model, view(preset).id).primitives;
const WARNING = /Sítě jsou orientační\. Nenahrazují vyjádření správců/;
/** Od domu na západ přes ulici; souřadnice stavby. */
const water = (more: object = {}) =>
  run('site.addUtility', {
    kind: 'water',
    points: [
      { x: 0, y: 6000 },
      { x: -12_400, y: 6000 },
    ],
    viewId: view().id,
    ...more,
  });

describe(`${T} 1 a 2: sítě z technické mapy`, () => {
  it('každý druh se vypíná zvlášť a upozornění zůstane, dokud je vidět aspoň jeden', () => {
    const [a, b] = [addNetwork('water'), addNetwork('sewer')];
    const images = () => draw().filter((p) => p.kind === 'image' && p.source.role === 'inženýrská síť');
    expect(images()).toHaveLength(2);
    setBackdrops([{ id: a, visible: false }]);
    expect(images().map((p) => p.source.elementId)).toEqual([b]);
    expect(siteLegend(e.model, view()).map((r) => r.label)).toContain('kanalizace, stávající orientačně');
    expect(siteLegend(e.model, view()).map((r) => r.label)).not.toContain('vodovod, stávající orientačně');
    expect(texts(draw()).join()).toMatch(WARNING);
    setBackdrops([{ id: b, visible: false }]);
    expect(texts(draw()).join()).not.toMatch(WARNING);
  });

  it('na výkrese je věta právě jednou, i po smazání legendy; vypnutá vrstva ani styl ji neskryjí', () => {
    addNetwork('water');
    const sheet = Object.values(e.model.sheets).find((s) => s.number === 'C.3')!;
    const all = () => {
      const lines = composeSheet(e.model, sheet.id)!.drawings.flatMap((d) =>
        texts(d.content?.primitives ?? []),
      );
      return lines.join(' ').match(/Sítě jsou orientační/g)?.length ?? 0;
    };
    expect(all()).toBe(1);
    const legend = Object.values(e.model.schedules).find(
      (s) => s.source === 'site-legend' && s.filter.viewId === view().id,
    );
    if (legend) run('schedule.delete', { scheduleId: legend.id });
    expect(all()).toBe(1);
  });

  it('zdroj: technická mapa stojí zvlášť a bez CC BY 4.0', () => {
    addNetwork('water');
    const credit = texts(draw()).find((t) => t.startsWith('Podklad'))!;
    expect(credit).toMatch(/CC BY 4\.0, upraveno; sítě: digitální technická mapa, ČÚZK – on-line, 2026$/);
  });

  it('nový výřez stejného druhu nahradí starý na místě, jiný druh nechá', () => {
    const a = addNetwork('water');
    setBackdrops([{ id: a, strength: 40 }]);
    addNetwork('gas');
    expect(addNetwork('water')).toBe(a);
    expect(e.model.site!.images.filter((i) => i.kind === 'network')).toHaveLength(2);
    expect(viewBackdrops(e.model, view()).find((b) => b.id === a)!.strength).toBe(40);
  });

  it('malý výřez uvnitř velkého velký nenahradí, jinak by druhý pohled přišel o zbytek území', () => {
    const big = boxAround(CENTER, { width: 780, depth: 554 });
    const image = {
      box: big,
      data: png(78, 55, () => true),
      kind: 'network',
      layer: 'water',
      origin: 'cuzk',
      fetched: DAY,
    };
    const a = run('site.addBackdrop', { image }).created[0]!;
    const b = addNetwork('water');
    expect(b).not.toBe(a);
    expect(e.model.site!.images.filter((i) => i.layer === 'water').map((i) => i.box.x1 - i.box.x0)).toEqual([
      780, 100,
    ]);
  });

  it('základy 11: jiná barva sítě ve stylu obrázek přebarví, výchozí ne', () => {
    addNetwork('water');
    const tint = () =>
      draw().flatMap((p) => (p.kind === 'image' && p.source.role === 'inženýrská síť' ? [p.tint] : []));
    expect(tint()).toEqual([undefined]);
    run('display.setItems', { viewId: view().id, items: { 'site.netWater': { color: '#123456' } } });
    expect(tint()).toEqual(['#123456']);
  });
});

describe(`${T} 3: klik na síť`, () => {
  it('pod kurzorem je jen druh, který je tam nakreslený a zapnutý', () => {
    const a = addNetwork('water');
    const [x, y] = CENTER;
    const at = (dy: number) => networkLayersAt(e.model, view(), [x + 20, y - 0.5 + dy], 1);
    expect([at(0), at(10)]).toEqual([['water'], []]);
    setBackdrops([{ id: a, visible: false }]);
    expect(at(0)).toEqual([]);
  });

  it('správce, způsob pořízení a materiál z odpovědi služby; odejde jen bod a výřez', async () => {
    const asked: string[] = [];
    const reply = {
      features: [1, 2].map(() => ({
        properties: {
          objektovytypnazev: 'Trasa stokové sítě',
          nazevspravce: 'Vymyšlené vodovody',
          zpusobporizeniti: 'přibližným zákresem',
          neuplnadata: true,
          material: 'zděná stoka',
          datumvkladu: '2026-01-19T00:00:00',
        },
      })),
    };
    const download = ({ url }: { url: string }) => (
      asked.push(url),
      Promise.resolve(text(JSON.stringify(reply)))
    );
    const list = await fetchNetworkInfo({ download }, CENTER, ['sewer']);
    expect(list).toEqual([
      {
        title: 'Trasa stokové sítě',
        manager: 'Vymyšlené vodovody',
        method: 'přibližným zákresem',
        incomplete: true,
        material: 'zděná stoka',
        added: '2026-01-19',
      },
    ]);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/^https:\/\/dmvs\.cuzk\.gov\.cz\/api\/wms\/dtm_ti_ver\?.*GetFeatureInfo.*kan/);
    expect(() => readNetworkInfo(text('<html>'))).toThrow(/nečekaném tvaru/);
  });
});

describe(`${T} 4: vlastní přípojky`, () => {
  it('vodovodní přípojka: délka 12,4 m, pásmo 1,5 m na každou stranu a ulice nabídnutá jako dotčená', () => {
    run('site.setParcelRole', {
      role: null,
      parcelIds: e.model.site!.parcels.filter((p) => p.number === '4117').map((p) => p.id),
    });
    const r = water();
    const u = e.model.site!.utilities![0]!;
    expect(utilityLength(u)).toBeCloseTo(12.4, 1);
    expect(zoneOf(u)).toMatchObject({
      side: 1.5,
      law: expect.stringContaining('274/2001'),
      note: expect.stringContaining('řadu'),
    });
    const numbers = suggestedAffected(e.model).map(
      (id) => e.model.site!.parcels.find((p) => p.id === id)!.number,
    );
    expect(numbers).toContain('4117');
    expect(r.output).toMatchObject({ suggested: suggestedAffected(e.model) });
    const band = draw().filter((p) => p.source.role === 'ochranné pásmo');
    expect(band).toHaveLength(1);
    expect(siteLegend(e.model, view()).map((x) => x.label)).toContain('vodovodní přípojka');
    run('site.setParcelRole', { role: 'affected', parcelIds: suggestedAffected(e.model) });
    expect(suggestedAffected(e.model)).toEqual([]);
  });

  it('pás má z obou stran stejnou šířku a v lomu se nepřekrývá; průměr se přičte od líce', () => {
    const area = (rings: readonly (readonly { x: number; y: number }[])[]) =>
      rings.reduce(
        (sum, r) =>
          sum +
          Math.abs(
            r.reduce((a, p, i) => {
              const q = r[(i + 1) % r.length]!;
              return a + (p.x * q.y - q.x * p.y) / 2;
            }, 0),
          ),
        0,
      );
    expect(
      area(
        zoneBand(
          [
            { x: 0, y: 0 },
            { x: 10_000, y: 0 },
          ],
          1500,
        ),
      ),
    ).toBeCloseTo(30e6, 0);
    const bent = area(
      zoneBand(
        [
          { x: 0, y: 0 },
          { x: 10_000, y: 0 },
          { x: 10_000, y: 10_000 },
        ],
        1500,
      ),
    );
    expect(bent).toBeLessThan(60e6);
    expect(bent).toBeGreaterThan(58e6);
    expect(bandHalf({ kind: 'water', purpose: 'connection', dn: 200 })).toBeCloseTo(1.6);
  });

  it.each([
    [{ kind: 'sewer', dn: 500, depth: 2 }, 1.5],
    [{ kind: 'sewer', dn: 600, depth: 2 }, 2.5],
    [{ kind: 'sewer', dn: 300, depth: 3 }, 2.5],
    [{ kind: 'power' }, 1],
    [{ kind: 'power', zoneKey: 'power-air-low' }, 0],
    [{ kind: 'gas' }, 1],
    [{ kind: 'heat' }, 2.5],
    [{ kind: 'telecom' }, 0.5],
    [{ kind: 'telecom', zoneKey: 'telecom-air' }, null],
    [{ kind: 'gas', zone: 3 }, 3],
  ] as const)('pásmo podle předpisu: %j → %s m', (u, side) => {
    expect(zoneOf({ purpose: 'connection', ...u }).side).toBe(side);
  });

  it('základy 17: posun domu přípojkou v ulici nepohne; druh, průměr a trasa se mění příkazem, null údaj smaže', () => {
    const id = water({ dn: 32 }).created[0]!;
    const own = () => e.model.site!.utilities![0]!;
    const before = own().points;
    run('project.setGeoreference', { ...e.model.project.georef, sjtskY: e.model.project.georef.sjtskY + 5 });
    expect(own().points).toEqual(before);
    run('site.updateUtility', { utilityId: id, dn: null, kind: 'power', zoneKey: 'power-ground-high' });
    expect(own()).toEqual({
      id,
      kind: 'power',
      purpose: 'connection',
      points: before,
      zoneKey: 'power-ground-high',
    });
    run('site.updateUtility', { utilityId: id, kind: 'water' });
    expect(own().zoneKey).toBeUndefined();
    expect(e.execute('site.updateUtility', { utilityId: id, zoneKey: 'gas-town' }).ok).toBe(false);
    run('site.deleteUtility', { utilityIds: [id] });
    expect(e.model.site!.utilities).toBeUndefined();
  });

  it('změna druhu zruší i ruční pásmo; zamčený pohled přidání nezastaví a nezmění se', () => {
    const id = water({ zone: 12 }).created[0]!;
    run('site.updateUtility', { utilityId: id, kind: 'gas' });
    expect(e.model.site!.utilities![0]!.zone).toBeUndefined();
    run('view.setLock', { viewId: view().id, locked: true, onConflict: 'reset' });
    const before = view();
    water();
    expect(e.model.site!.utilities).toHaveLength(2);
    expect(view()).toBe(before);
  });

  it('projekt bez polohy přípojku odmítne s návodem', () => {
    run('project.setGeoreference', { sjtskY: 0, sjtskX: 0, rotationDeg: 0, elevationBpv: 0 });
    const r = e.execute('site.addUtility', {
      kind: 'water',
      points: [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
      ],
    });
    expect(r.ok ? '' : r.error.message).toMatch(/nemá polohu/);
  });

  it('délka na pozemku je součet úseků uvnitř; dotyk hranice se nepočítá', () => {
    water();
    const total = crossings(e.model).reduce((n, c) => n + c.length, 0);
    expect(total).toBeLessThanOrEqual(12.41);
    expect(total).toBeGreaterThan(8);
  });
});

describe(`${T} 5: stažení sítí`, () => {
  const net = (reply: (url: string) => Uint8Array | null) => ({
    download: ({ url }: { url: string }) => {
      const b = reply(url);
      return b ? Promise.resolve(b) : Promise.reject(Object.assign(new Error('x'), { name: 'TimeoutError' }));
    },
  });
  const px = { w: 8, h: 8 };

  it('šest druhů zvlášť; prázdný se neuloží a ohlásí', async () => {
    const got = await fetchNetworks(
      net((url) => onePng(8, 8, () => !url.includes('=teplo'))),
      BOX,
      px,
    );
    expect(Object.keys(got.layers)).toEqual(['power', 'telecom', 'water', 'sewer', 'gas']);
    expect(got.empty).toEqual(['heat']);
  });

  it('jeden druh neodpoví do 20 s: nevrátí se nic, neúplné sítě by vypadaly jako úplné', async () => {
    const slow = net((url) => (url.includes('=voda') ? null : onePng(8, 8, () => true)));
    await expect(fetchNetworks(slow, BOX, px)).rejects.toThrow(/do 20 s/);
  });

  it('prázdný nebo poškozený obrázek uloženou síť nenahradí', async () => {
    const blank = net(() => onePng(8, 8, () => false));
    await expect(fetchNetwork(blank, BOX, px, 'water')).rejects.toThrow(/ve výřezu nemá/);
    const broken = net(() => onePng(8, 8, () => true).map((b, i) => (i > 41 && i < 60 ? 255 : b)));
    await expect(fetchNetwork(broken, BOX, px, 'water')).rejects.toThrow(/technické mapy přišel poškozený/);
  });

  it('krytí bodů PNG se přečte přesně', () => {
    const a = pngAlpha(onePng(5, 3, (x, y) => x === 4 && y === 2))!;
    expect([a.w, a.h, [...a.alpha].map((v) => (v ? 1 : 0)).join('')]).toEqual([5, 3, '000000000000001']);
  });
});
