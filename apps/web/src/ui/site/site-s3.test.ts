// Okno Situace se sítěmi a přípojkami bez prohlížeče (docs/navrh-situace.md kap. 8, etapa S3): klik na síť, výpadek
// služby, kreslení přípojky myší i číslem, tah bodu a stažení sítí.
import {
  buildSample,
  findSample,
  jtskToPlan,
  planFrame,
  sequentialIds,
  siteNumbers,
  utilityLength,
  type Vec2,
  type View,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Controller } from '../../interaction/controller.ts';
import { SiteSurface } from '../../interaction/site/surface.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { drawUtility, pickedUtility, pickUtility, siteUi } from '../../session/site-ui.ts';
import { openInActive } from '../../session/windows.ts';
import { BackdropAdder } from './add.ts';
import { otherBackdrops, shortNames } from './BackdropList.tsx';
import { BackdropCheck } from './check.ts';
import { saveBackdrops } from './open.ts';
import { networkRows } from './site-networks.tsx';
import { dead, network } from './site-kit.ts';

const T = 'navrh-situace S3';

function open() {
  const s = new Session(buildSample(findSample('situace-site')!, sequentialIds()));
  const id = Object.values(s.model.views).find((v) => v.sitePlan?.preset === 'c3')!.id;
  openInActive(s, id);
  const vp = new Viewport();
  vp.resize(1200, 850);
  const surface = new SiteSurface(s, id, vp, () => undefined);
  surface.zoomTo(false);
  const mouse = new Controller(s, surface);
  const at = (p: Vec2, more: object = {}) => {
    const q = vp.toScreen(p);
    return { x: q.x, y: q.y, button: 0, shift: false, ctrl: false, alt: true, ...more };
  };
  const click = (p: Vec2, more: object = {}) => (
    mouse.move(at(p, more)),
    mouse.down(at(p, more)),
    mouse.up(at(p, more))
  );
  const type = (text: string) => [...text].forEach((key) => press(key));
  const press = (key: string) => mouse.key({ key, shift: false, ctrl: false, alt: false });
  const own = () => s.model.site?.utilities ?? [];
  const plan = (i: number) =>
    own()[i]!.points.map((p) => jtskToPlan(planFrame(s.model.project.georef, undefined), p));
  return {
    s,
    id,
    vp,
    surface,
    mouse,
    at,
    click,
    type,
    press,
    own,
    plan,
    view: () => s.model.views[id] as View,
  };
}
const settled = () => new Promise((r) => setTimeout(r));

describe(`${T} 3: klik na síť`, () => {
  it('okénko řekne správce; mimo síť nic neodejde a dotaz nese jen bod', async () => {
    const { s, click, plan, surface } = open();
    const { asked, net } = network();
    siteUi(s).net = net;
    expect(surface.tool.hint()).toBe('Klik na síť ukáže správce a jak byla zaměřená.');
    // Kanalizace vede koncem kanalizační přípojky, kousek vedle po směru ulice.
    const end = plan(1).at(-1)!;
    click({ x: end.x + 0.589 * 5000, y: end.y + 0.808 * 5000 });
    expect(siteUi(s).network?.state).toBe('run');
    await settled();
    expect(siteUi(s).network).toMatchObject({
      state: 'ok',
      list: [{ title: 'Trasa stokové sítě', method: 'přibližným zákresem' }],
    });
    expect(asked).toHaveLength(1);
    expect(asked[0]!.url).toMatch(/^https:\/\/dmvs\.cuzk\.gov\.cz\/.*LAYERS=kan&/);
    surface.tool.escape();
    click({ x: 56_500, y: -11_800 });
    expect([siteUi(s).network, asked.length]).toEqual([null, 1]);
  });

  it('bez internetu okénko řekne, že to teď nejde, a projekt se nezmění', async () => {
    const { s, click, plan } = open();
    siteUi(s).net = { download: () => Promise.reject(new Error('offline')) };
    const before = s.model;
    const end = plan(1).at(-1)!;
    click({ x: end.x + 0.589 * 5000, y: end.y + 0.808 * 5000 });
    await settled();
    expect(siteUi(s).network).toMatchObject({ state: 'fail', error: expect.stringMatching(/není dostupná/) });
    expect(s.model).toBe(before);
  });
});

describe(`${T} 4: kreslení přípojky myší`, () => {
  it('standard-rucni-kresleni 2: délka číslem, Backspace, Enter; hotová je vybraná, jeden krok Zpět', () => {
    const { s, id, surface, click, type, press, own, mouse, at } = open();
    siteUi(s).next = { kind: 'gas', purpose: 'connection' };
    drawUtility(s, id);
    expect(surface.tool.hint()).toMatch(/začátek: plynovodní přípojka/);
    const a = { x: 20_000, y: -20_000 };
    click(a);
    mouse.move(at({ x: 30_000, y: -20_000 }));
    expect(surface.tool.tracker()?.map((f) => f.label)).toEqual(['Délka', 'Úhel']);
    type('8000');
    press('Enter');
    click({ x: 28_000, y: -30_000 });
    press('Backspace');
    expect(surface.tool.overlay().ghosts?.length).toBeGreaterThan(0);
    press('Enter');
    expect(own()).toHaveLength(4);
    const last = own()[3]!;
    expect([last.kind, last.points.length, utilityLength(last)]).toEqual(['gas', 2, 8]);
    expect(pickedUtility(s)?.id).toBe(last.id);
    expect(surface.tool).toBe(surface.select);
    s.undo();
    expect(own()).toHaveLength(3);
  });

  it('standard-rucni-kresleni 2.3: začátek se chytí na roh domu, Alt přichycení vypne; Shift drží směr', () => {
    const { s, id, surface, plan, mouse, at, click } = open();
    drawUtility(s, id);
    // Roh domu je 1,8 m od začátku vodovodní přípojky podél zdi.
    const w = plan(0)[0]!;
    const corner = { x: w.x - 0.589 * 1800, y: w.y - 0.808 * 1800 };
    const near = { x: corner.x + 60, y: corner.y + 40 };
    mouse.move(at(near, { alt: false }));
    expect(surface.tool.overlay().snap?.label).toMatch(/roh/);
    mouse.move(at(near));
    expect(surface.tool.overlay().snap).toBeNull();
    click({ x: 20_000, y: -20_000 });
    mouse.move(at({ x: 30_000, y: -20_900 }, { shift: true, alt: false }));
    expect(surface.tool.tracker()?.[1]?.value).toBe('0°');
    expect([surface.tool.escape(), surface.tool === surface.draw]).toEqual([true, true]);
    surface.tool.escape();
    expect(surface.tool).toBe(surface.select);
  });

  it('základy 25: tah konce pohne jen koncem, tah za střed úseku přidá lom, Esc vrátí, Delete smaže', () => {
    const { s, plan, mouse, at, own, press, surface } = open();
    pickUtility(s, own()[0]!.id);
    const [a, b] = plan(0) as [Vec2, Vec2];
    const drag = (from: Vec2, to: Vec2) => (mouse.down(at(from)), mouse.move(at(to)));
    drag(b, { x: b.x - 1000, y: b.y });
    mouse.up(at({ x: b.x - 1000, y: b.y }));
    expect(plan(0)[0]!.x).toBeCloseTo(a.x, 0);
    expect(plan(0)[1]!.x).toBeCloseTo(b.x - 1000, -1);
    s.undo();
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    drag(m, { x: m.x, y: m.y + 2000 });
    surface.tool.escape();
    mouse.up(at(m));
    expect(plan(0)).toHaveLength(2);
    drag(m, { x: m.x, y: m.y + 2000 });
    mouse.up(at({ x: m.x, y: m.y + 2000 }));
    expect(plan(0)).toHaveLength(3);
    press('Delete');
    expect(own()).toHaveLength(2);
  });
});

describe(`${T}: nálezy kontroly rozdílu`, () => {
  it('přípojka jde vybrat i v pohledu, který si podklady ještě neuložil', () => {
    const { s, id, plan, click } = open();
    const { sitePlan, ...rest } = s.model.views[id]!;
    const backdrops = sitePlan!.backdrops.filter((b) => b.id !== 'utilities' && b.id !== 'zones');
    s.editor.load({
      ...s.model,
      views: { ...s.model.views, [id]: { ...rest, sitePlan: { ...sitePlan!, backdrops } } },
    });
    const [a, b] = plan(0) as [Vec2, Vec2];
    click({ x: a.x * 0.7 + b.x * 0.3, y: a.y * 0.7 + b.y * 0.3 });
    expect(pickedUtility(s)?.kind).toBe('water');
  });

  it('zvednutý bod položený na číslo parcely číslo nechytí', () => {
    const { s, surface, plan, click, mouse, at, view } = open();
    pickUtility(s, s.model.site!.utilities![0]!.id);
    click(plan(0)[1]!);
    const n = siteNumbers(s.model, view(), surface.textScale).shown.find((x) => x.parcel.number === '4117')!;
    click(n.at);
    expect(plan(0)[1]!.x).toBeCloseTo(n.at.x, -1);
    mouse.move(at({ x: n.at.x + 9000, y: n.at.y }));
    expect(surface.select.dragged).toBeNull();
  });

  it('Ukončit zahodí rozkreslenou trasu, další kreslení začíná od začátku', () => {
    const { s, id, surface, click } = open();
    drawUtility(s, id);
    click({ x: 20_000, y: -20_000 });
    drawUtility(s, null);
    drawUtility(s, id);
    expect(surface.tool.hint()).toMatch(/^Klikni začátek/);
  });
});

describe(`${T} 1 a 5: stažení a kontrola`, () => {
  function adder(reply?: Parameters<typeof network>[0]) {
    const { s, id, view } = open();
    const { asked, net } = network(reply);
    const a: BackdropAdder = new BackdropAdder(() => s.model, id, net, '2026-12-25', () => undefined, (g) => saveBackdrops(s, id, '2026-12-25', g)); // prettier-ignore
    for (const p of ['parcels', 'names', 'photo', 'survey'] as const) a.setWant(p, false);
    return { s, a, asked, view };
  }

  it('otevření situace, zaškrtnutí ani výběr výkresu nic nepošle; Stáhnout pošle šest druhů sítí', async () => {
    const { s, a, asked, view } = adder();
    a.setWant('networks', true);
    expect(asked).toEqual([]);
    const ids = networkRows(s.model, view()).flatMap(([, b]) => b.map((x) => x.id));
    await a.download();
    expect(asked.map((r) => new URL(r.url).searchParams.get('LAYERS')).sort()).toEqual([
      'el_kom',
      'el_ved',
      'kan',
      'plyn',
      'teplo',
      'voda',
    ]);
    expect(networkRows(s.model, view()).flatMap(([, b]) => b.map((x) => x.id))).toEqual(ids);
    expect(a.jobs[0]).toMatchObject({ state: 'ok', text: expect.stringContaining('teplo') });
    // Okno zůstane otevřené, ať je vidět, co mapa nemá.
    expect(a.finished).toBe(false);
  });

  it('služba neodpoví do 20 s: zůstane uložený obrázek s datem a chyba se ukáže', async () => {
    const { s, a } = adder((url) => (url.includes('voda') ? dead() : undefined));
    const before = s.model.site!.images;
    a.setWant('networks', true);
    await a.download();
    expect(a.jobs[0]).toMatchObject({ state: 'fail', text: expect.stringMatching(/do 20 s/) });
    expect(s.model.site!.images).toBe(before);
    const check = new BackdropCheck(
      () => s.model,
      network(dead).net,
      () => undefined,
      () => false,
    );
    await check.start();
    const row = check.rows.find((r) => r.name === 'Vodovod')!;
    expect(row).toMatchObject({
      when: 'staženo 23. 12. 2026',
      state: 'fail',
      text: expect.stringMatching(/do 20 s.*Zůstává uložená verze/),
    });
  });

  it('maketa SI1: sítě a přípojky mají vlastní skupiny, v seznamu ostatních podkladů nejsou', () => {
    const { s, view } = open();
    expect(networkRows(s.model, view()).map(([l]) => l)).toEqual([
      'power',
      'telecom',
      'water',
      'sewer',
      'gas',
    ]);
    expect(otherBackdrops(s.model, view()).some((b) => b.id === 'utilities' || b.id === 'zones')).toBe(false);
    expect(shortNames(s.model, view())).toBe('parcely, čísla, polohopis');
  });
});
