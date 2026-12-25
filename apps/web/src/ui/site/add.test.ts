// Přidat podklady a Zkontrolovat změny bez prohlížeče (docs/navrh-situace.md kap. 8, S1 a S2). Služby ČÚZK jsou náhradní
// (terrain/fake-cuzk.ts).
import { backdropName, SITE_PARTS, viewBackdrops, type View } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { windowSite } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { areasAnswer } from '../terrain/fake-cuzk-map.ts';
import { answer } from '../terrain/fake-cuzk.ts';
import { closeAdd, newSite, openAdd, openCheck } from './open.ts';
import { dead, empty, network, withoutNetworks } from './site-kit.ts';

describe('navrh-situace S1: Přidat podklady', () => {
  it('navrh-situace S1 9: otevření, výkres, zaškrtnutí ani tažení nic neposílají', () => {
    const { s, view } = empty();
    const { net, asked } = network();
    openAdd(s, view().id, net);
    const a = siteUi(s).adder!;
    expect(a.box).not.toBeNull();
    for (const key of ['c1', 'c2', 'c3', 'c1'] as const) a.setSheet(key);
    for (const part of SITE_PARTS) a.setWant(part, !a.want[part]);
    expect(a.bytes).toBeGreaterThan(0);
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
      expect(r.url).toMatch(/^https:\/\/(ags|services|dmvs)\.cuzk\.gov\.cz\//);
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
    expect(view().sitePlan?.preset).toBe('c2');
    s.undo();
    expect(s.model.site).toBeUndefined();
    expect(view().crop).toBeNull();
  });

  it('navrh-situace S1 7: snímek nepřijde, parcely ano: parcely zůstanou a Zkusit znovu stáhne jen snímek', async () => {
    const { s, view } = empty();
    let down = true;
    const { net, asked } = network((url) => (down && url.includes('ORTOFOTO') ? dead() : undefined));
    openAdd(s, view().id, net);
    const a = withoutNetworks(siteUi(s).adder!);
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
    const adder = withoutNetworks(siteUi(s).adder!);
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

    s.run('view.setLock', { viewId: view().id, locked: true, onConflict: 'reset' });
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
    await withoutNetworks(siteUi(s).adder!).download();
    const id = s.model.site!.parcels[0]!.id;
    s.run('site.setParcelRole', { parcelIds: [id], role: 'subject' });
    await openCheck(s, network().net);
    expect(siteUi(s).check!.rows.map((r) => r.text)).toEqual(['Beze změny', 'Beze změny', 'Beze změny']);

    // Parcela má v katastru jiný obrys, snímek nepřijde.
    const moved = (url: string) =>
      new TextEncoder().encode(new TextDecoder().decode(answer(url)).replaceAll('-1044000', '-1043990'));
    await openCheck(
      s,
      network((url) =>
        url.includes('ORTOFOTO')
          ? dead()
          : url.includes('MapServer/5')
            ? Promise.resolve(moved(url))
            : undefined,
      ).net,
    );
    const c = siteUi(s).check!;
    expect(c.rows[0]).toMatchObject({ state: 'changed', text: 'Změna u 1 parcely: 12/3 má jinou hranici' });
    expect(c.rows[2]).toMatchObject({ state: 'fail', text: expect.stringMatching(/Zůstává uložená verze/) });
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

const nondigital = (url: string) =>
  url.includes('MapServer/7') ? Promise.resolve(areasAnswer(false)) : undefined;
const visible = (s: Session, v: View) =>
  viewBackdrops(s.model, v).flatMap((b) => (b.visible ? [backdropName(s.model, b.id)] : []));

describe('navrh-situace S2: Přidat podklady pro výkres', () => {
  it('navrh-situace S2 1: C.2 stáhne parcely, katastrální mapu, ulice a snímek a zapne předvolbu', async () => {
    const { s, view } = empty();
    const { net, asked } = network();
    openAdd(s, view().id, net);
    const a = siteUi(s).adder!;
    a.setSheet('c2');
    expect(SITE_PARTS.filter((p) => a.want[p])).toEqual(['parcels', 'cadastre', 'names', 'photo']);
    expect(asked).toEqual([]);
    await a.download();
    expect(a.jobs.map((j) => j.state)).toEqual(['ok', 'ok', 'ok', 'ok']);
    expect(asked.filter((r) => r.url.endsWith('/dxf/ku/727164.zip'))).toHaveLength(1);
    expect(s.model.site?.cadastre).toMatchObject({ origin: 'cuzk', dated: '2026-12-18' });
    expect(s.model.site?.areas).toEqual([{ code: 727164, name: 'Vinohrady', digital: true }]);
    expect(visible(s, view())).toEqual(['Čísla parcel', 'Hranice parcel', 'Názvy ulic', 'Budovy a značky']);
    expect(s.model.site?.images).toHaveLength(1);
    s.undo();
    expect(s.model.site).toBeUndefined();
    expect(view().sitePlan?.preset).toBeUndefined();
  });

  it('navrh-situace S2 2: C.1 stáhne topografickou mapu a pohled má 1 : 2000', async () => {
    const { s, view } = empty();
    openAdd(s, view().id, network().net);
    siteUi(s).adder!.setSheet('c1');
    await siteUi(s).adder!.download();
    expect(view()).toMatchObject({ scale: 2000, sitePlan: { preset: 'c1' } });
    expect(visible(s, view())).toEqual(['Topografická mapa']);
  });

  it('posunutý rámeček platí i s předvolbou; další podklad do hotového pohledu ho nepřestaví', async () => {
    const { s, view } = empty();
    openAdd(s, view().id, network().net);
    const a = siteUi(s).adder!;
    a.setSheet('c2');
    const [e, n] = a.center!;
    a.moveTo([e + 30, n]);
    await a.download();
    const mid = (view().crop!.min.x + view().crop!.max.x) / 2;
    expect(mid / 1000).toBeCloseTo(e + 30 + s.model.project.georef.sjtskY, 1);
    s.run('view.setScale', { viewId: view().id, scale: 250 });
    const before = view().crop;
    openAdd(s, view().id, network().net);
    const more = siteUi(s).adder!;
    expect(more.sheet.key).toBe('c2');
    for (const p of ['parcels', 'cadastre', 'names', 'photo'] as const) more.setWant(p, false);
    more.setWant('map', true);
    await more.download();
    expect(view()).toMatchObject({ scale: 250, crop: before });
    // Výslovně přidaný podklad je v hotovém pohledu hned vidět.
    expect(visible(s, view())).toContain('Topografická mapa');
  });

  it('navrh-situace S2 6: území bez digitální mapy – důvod se jménem a obrázek mapy na tlačítko', async () => {
    const { s, view } = empty();
    const { net, asked } = network(nondigital);
    openAdd(s, view().id, net);
    const a = siteUi(s).adder!;
    a.setSheet('c2');
    await a.download();
    expect(a.noMap).toBe(
      'Území Vinohrady nemá digitální katastrální mapu, katastr ji vede jen jako obrázek.',
    );
    expect(a.jobs.find((j) => j.part === 'cadastre')).toMatchObject({ state: 'fail', text: a.noMap });
    expect(siteUi(s).adder).toBe(a);
    expect(asked.some((r) => /wms|dxf/.test(r.url))).toBe(false);
    await a.usePicture();
    expect(siteUi(s).adder).toBeNull();
    expect(s.model.site?.images.map((i) => i.kind)).toEqual([undefined, 'cadastre']);
    expect(visible(s, view())).toContain('Obrázek katastrální mapy');
    expect(visible(s, view())).not.toContain('Čísla parcel');
  });

  it('navrh-situace 6.3: Zkontrolovat porovná i katastrální mapu, ulice a topografickou mapu', async () => {
    const { s, view } = empty();
    openAdd(s, view().id, network().net);
    const a = siteUi(s).adder!;
    a.setSheet('c2');
    a.setWant('map', true);
    await a.download();
    await openCheck(s, network().net);
    // Snímek leží nad topografickou mapou, jinak by ho zakryla.
    const order = viewBackdrops(s.model, view()).map((b) => backdropName(s.model, b.id));
    expect(order.slice(-2)).toEqual(['Letecký snímek', 'Topografická mapa']);
    const names = ['Parcely a čísla', 'Katastrální mapa', 'Názvy ulic a adresy', 'Letecký snímek', 'Topografická mapa']; // prettier-ignore
    expect(
      siteUi(s)
        .check!.rows.map((r) => r.name)
        .sort(),
    ).toEqual([...names].sort());
    expect(siteUi(s).check!.rows.every((r) => r.state === 'same')).toBe(true);

    const renamed = (url: string) =>
      new TextEncoder().encode(new TextDecoder().decode(answer(url)).replace('Vzorová', 'Nová'));
    await openCheck(
      s,
      network((url) => (url.includes('MapServer/4') ? Promise.resolve(renamed(url)) : undefined)).net,
    );
    const c = siteUi(s).check!;
    expect(c.changes.map((r) => r.key)).toEqual(['names']);
    c.replaceAll();
    expect(s.model.site?.names?.streets[0]?.name).toBe('Nová');
  });
});
