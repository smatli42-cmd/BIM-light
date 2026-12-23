// Okna situace bez prohlížeče (docs/navrh-situace.md kap. 8, etapa S1). Služby ČÚZK jsou náhradní (terrain/fake-cuzk.ts).
import {
  buildSample,
  findSample,
  sequentialIds,
  SITE_ROLE,
  siteNumbers,
  viewBackdrops,
  type DownloadRequest,
  type View,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { runLiveCall } from '../../ai/live/live-runner.ts';
import { attachSite, SiteSurface } from '../../interaction/site/surface.ts';
import { Controller } from '../../interaction/controller.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { viewDrawing } from '../../render/drawings.ts';
import { windowSite } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { pickedParcel, siteUi } from '../../session/site-ui.ts';
import { openInActive } from '../../session/windows.ts';
import { answer } from '../terrain/fake-cuzk.ts';
import { closeAdd, newSite, openAdd, openCheck } from './open.ts';
import { moveBackdrop, setBackdrop } from './BackdropList.tsx';

const dead = () => Promise.reject(Object.assign(new Error('x'), { name: 'TimeoutError' }));

function network(over: (url: string) => Promise<Uint8Array> | undefined = () => undefined) {
  const asked: DownloadRequest[] = [];
  return {
    asked,
    net: {
      download: (r: DownloadRequest) => {
        asked.push(r);
        return over(r.url) ?? Promise.resolve(answer(r.url));
      },
    },
  };
}

/** Prázdný projekt s polohou a otevřenou situací. */
function empty() {
  const s = new Session();
  s.run('project.setGeoreference', {
    ...s.model.project.georef,
    sjtskY: 741_485,
    sjtskX: 1_044_032,
    elevationBpv: 244.05,
  });
  newSite(s);
  return { s, view: () => windowSite(s, s.active) as View };
}

/** Ukázka situace v okně 1000 × 700 px. */
function sample() {
  const s = new Session(buildSample(findSample('situace')!, sequentialIds()));
  const v = Object.values(s.model.views).find((x) => x.kind === 'site') as View;
  openInActive(s, v.id);
  const vp = new Viewport();
  vp.resize(1000, 700);
  const surface = new SiteSurface(s, v.id, vp, () => undefined);
  surface.zoomTo(false);
  const mouse = new Controller(s, surface);
  const at = (p: { x: number; y: number }) => {
    const q = vp.toScreen(p);
    return { x: q.x, y: q.y, button: 0, shift: false, ctrl: false, alt: false };
  };
  const view = () => s.model.views[v.id] as View;
  const number = (n: string) => siteNumbers(s.model, view()).shown.find((x) => x.parcel.number === n)!;
  return { s, view, surface, mouse, at, number };
}

describe('navrh-situace S1: okno Situace', () => {
  it('navrh-situace S1 1: Nová situace otevře vlastní okno a půdorys pod ním zůstane', () => {
    const { s, view } = empty();
    expect(view()).toMatchObject({ kind: 'site', name: 'Situace', scale: 200 });
    expect(s.view.kind).toBeUndefined();
    openInActive(s, s.view.id);
    expect(windowSite(s, s.active)).toBeNull();
  });

  it('základy 20: výběr z půdorysu se do situace nepřenese, Delete a šipky stavbu nezmění', () => {
    const { s, view, mouse } = sample();
    openInActive(s, s.view.id);
    const wall = Object.values(s.model.elements).find((x) => x.category === 'wall')!;
    s.selection.add({ wallIds: [wall.id] });
    openInActive(s, view().id);
    expect(s.selection.empty).toBe(true);
    // Rozdělené okno: výběr zůstal ve vedlejším půdorysu.
    s.selection.add({ wallIds: [wall.id] });
    const before = s.model;
    for (const key of ['Delete', 'Backspace', 'ArrowLeft'])
      mouse.key({ key, shift: false, ctrl: false, alt: false });
    expect(s.model).toBe(before);
  });

  it('základy 6, 15: app_view přiblíží situaci, ne půdorys pod ní', async () => {
    const { s, surface } = sample();
    const off = attachSite(s, s.active, surface);
    const [plan, site] = [{ ...s.viewport }, surface.viewport.s];
    expect((await runLiveCall(s, 'app.view', { zoomTo: ['cokoli'] })).ok).toBe(true);
    expect(surface.viewport.s).toBeGreaterThan(site);
    expect(s.viewport.s).toBe(plan.s);
    off();
  });

  it('navrh-situace S1 3: číslo se táhne myší jedním krokem Zpět, Esc tažení zruší, klik nic nepohne', () => {
    const { s, view, surface, mouse, at, number } = sample();
    const n = number('2268');
    const to = { x: n.at.x + 6000, y: n.at.y + 4000 };
    mouse.down(at(n.at));
    mouse.up(at(n.at));
    expect(pickedParcel(s)?.number).toBe('2268');
    expect(view().sitePlan?.numbers[n.parcel.id]).toBeUndefined();
    mouse.down(at(n.at));
    mouse.move(at(to));
    mouse.key({ key: 'Escape', shift: false, ctrl: false, alt: false });
    mouse.up(at(to));
    expect(number('2268').moved).toBe(false);
    mouse.down(at(n.at));
    mouse.move(at(to));
    mouse.up(at(to));
    expect(number('2268').moved).toBe(true);
    expect(number('2268').at.x).toBeCloseTo(to.x, -2);
    // Rámeček předvýběru jde s číslem.
    expect(surface.tool.hovered?.at).toEqual(number('2268').at);
    s.undo();
    expect(number('2268').moved).toBe(false);
  });

  it('navrh-situace S1 5: pořadí a síla ze seznamu platí jen pro tento pohled', () => {
    const { s, view } = sample();
    newSite(s);
    const other = windowSite(s, s.active) as View;
    const before = viewBackdrops(s.model, other);
    const photo = viewBackdrops(s.model, view()).at(-1)!.id;
    moveBackdrop(s, view(), photo, 0);
    setBackdrop(s, view(), photo, { strength: 30 });
    expect(viewBackdrops(s.model, view())[0]).toMatchObject({ id: photo, strength: 30 });
    expect(viewBackdrops(s.model, s.model.views[other.id]!)).toEqual(before);
  });

  it('navrh-situace S1 6: uvedení zdroje je v kresbě, i když ho okno ukazuje jen ve spodní liště', () => {
    const { s, view, surface } = sample();
    const roles = viewDrawing(s, s.model, view().id).primitives.map((p) => p.source.role);
    expect(roles).toContain(SITE_ROLE.credit);
    expect(surface.tool.hint()).toMatch(/^Zdroj: ČÚZK, 2026, CC BY 4\.0/);
  });
});

describe('navrh-situace S1: Přidat podklady', () => {
  it('navrh-situace S1 9: otevření, výkres, zaškrtnutí ani tažení nic neposílají', () => {
    const { s, view } = empty();
    const { net, asked } = network();
    openAdd(s, view().id, net);
    const a = siteUi(s).adder!;
    expect(a.box).not.toBeNull();
    a.setSheet('c1');
    a.setWant('photo', false);
    a.moveTo([-741_400, -1_044_000]);
    a.resize(300, 200);
    closeAdd(s);
    expect(asked).toEqual([]);
  });

  it('navrh-situace S1 9: Ukázat mapu a Stáhnout pošlou jen výřez, nic o projektu; mapa v okně projekt nemění', async () => {
    const { s, view } = empty();
    const { net, asked } = network();
    openAdd(s, view().id, net);
    const a = siteUi(s).adder!;
    const model = s.model;
    await a.showMap();
    expect(asked.length).toBeGreaterThan(0);
    expect(s.model).toBe(model);
    expect(a.pictures).toHaveLength(1);
    await a.download();
    for (const r of asked) {
      expect(r.url).toMatch(/^https:\/\/ags\.cuzk\.gov\.cz\//);
      expect(decodeURIComponent(r.url)).not.toMatch(new RegExp(`${s.model.project.name}|Situace`));
    }
  });

  it('navrh-situace S1 2: Stáhnout uloží podklady, výřez i měřítko jedním krokem Zpět a okno zavře', async () => {
    const { s, view } = empty();
    openAdd(s, view().id, network().net);
    const a = siteUi(s).adder!;
    a.setSheet('c2');
    await a.download();
    expect(siteUi(s).adder).toBeNull();
    expect(view().scale).toBe(500);
    expect(view().crop!.max.x - view().crop!.min.x).toBeCloseTo(195_000, -1);
    expect(viewBackdrops(s.model, view()).filter((b) => b.visible)).toHaveLength(3);
    s.undo();
    expect(s.model.site).toBeUndefined();
    expect(view().crop).toBeNull();
  });

  it('navrh-situace S1 7: snímek nepřijde, parcely ano: parcely zůstanou a Zkusit znovu stáhne jen snímek', async () => {
    const { s, view } = empty();
    let down = true;
    const { net, asked } = network((url) => (down && url.includes('ORTOFOTO') ? dead() : undefined));
    openAdd(s, view().id, net);
    const a = siteUi(s).adder!;
    await a.download();
    expect(s.model.site?.parcels).toHaveLength(1);
    expect(s.model.site?.images).toHaveLength(0);
    expect(a.jobs.find((j) => j.part === 'photo')).toMatchObject({
      state: 'fail',
      text: expect.stringMatching(/do 20 s/),
    });
    down = false;
    asked.length = 0;
    await a.download();
    expect(asked.every((r) => r.url.includes('ORTOFOTO'))).toBe(true);
    expect(s.model.site?.images).toHaveLength(1);
    expect(siteUi(s).adder).toBeNull();
  });

  it('neuložené podklady se příště stáhnou znovu; zamčená situace nic neposílá', async () => {
    const { s, view } = empty();
    const { net, asked } = network();
    openAdd(s, view().id, net);
    const adder = siteUi(s).adder!;
    const run = s.run.bind(s);
    s.run = (() => ({ ok: false, error: { code: 'busy', message: 'x' } })) as unknown as typeof s.run;
    await adder.download();
    expect(adder.error).toMatch(/nepodařilo uložit/);
    expect(siteUi(s).adder).toBe(adder);
    s.run = run;
    const sent = asked.length;
    await adder.download();
    expect(asked.length).toBeGreaterThan(sent);
    expect(s.model.site?.images).toHaveLength(1);

    s.run('view.setLock', { viewId: view().id, locked: true });
    openAdd(s, view().id, net);
    expect(view().locked).toBe(true);
    expect(siteUi(s).adder).toBeNull();
  });

  it('navrh-situace 6.1: projekt bez polohy ji dostane z hledání, stavba stojí na nalezeném místě', async () => {
    const s = new Session();
    newSite(s);
    openAdd(s, windowSite(s, s.active)!.id, network().net);
    const a = siteUi(s).adder!;
    expect(a.center).toBeNull();
    a.setText('Riegrovy sady, Praha');
    await a.search();
    a.moveTo([-741_450, -1_044_020]);
    await a.download();
    expect(s.model.project.georef).toMatchObject({ sjtskY: 741_485.39, sjtskX: 1_044_032.03 });
  });
});

describe('navrh-situace 6.3: Zkontrolovat změny', () => {
  it('stejná data = Beze změny; výpadek jednoho podkladu druhý nezdrží; Nahradit nechá označení', async () => {
    const { s, view } = empty();
    openAdd(s, view().id, network().net);
    await siteUi(s).adder!.download();
    const id = s.model.site!.parcels[0]!.id;
    s.run('site.setParcelRole', { parcelIds: [id], role: 'subject' });
    await openCheck(s, network().net);
    expect(siteUi(s).check!.rows.map((r) => r.text)).toEqual(['Beze změny', 'Beze změny']);

    // Parcela má v katastru jiný obrys, snímek nepřijde.
    const moved = (url: string) =>
      new TextEncoder().encode(new TextDecoder().decode(answer(url)).replaceAll('-1044000', '-1043990'));
    await openCheck(
      s,
      network((url) => (url.includes('ORTOFOTO') ? dead() : Promise.resolve(moved(url)))).net,
    );
    const c = siteUi(s).check!;
    expect(c.rows[0]).toMatchObject({ state: 'changed', text: 'Změna u 1 parcely: 12/3 má jinou hranici' });
    expect(c.rows[1]).toMatchObject({ state: 'fail', text: expect.stringMatching(/Zůstává uložená verze/) });
    const model = s.model;
    expect(s.model).toBe(model);
    c.replaceAll();
    expect(c.rows[0]!.state).toBe('done');
    expect(s.model.site!.parcels[0]).toMatchObject({ id, role: 'subject' });
    expect(JSON.stringify(s.model.site!.parcels[0]!.rings)).toContain('-1043990');

    // Obojí nové: Nahradit vše je jeden krok Zpět.
    const old = s.model;
    await openCheck(
      s,
      network((url) => (url.includes('ORTOFOTO') ? undefined : Promise.resolve(answer(url)))).net,
    );
    const all = siteUi(s).check!;
    s.run('site.replaceBackdrop', {
      backdropId: old.site!.images[0]!.id,
      image: { ...old.site!.images[0]!, id: undefined, use: undefined },
    });
    const now = s.model;
    all.replaceAll();
    expect(s.model).not.toBe(now);
    s.undo();
    expect(s.model).toBe(now);
  });
});
