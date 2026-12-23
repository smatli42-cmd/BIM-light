import {
  createCoreRegistry,
  createEmptyProject,
  Editor,
  OUTSIDE,
  sequentialIds,
  toJtsk,
  type DownloadRequest,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { answer } from './fake-cuzk.ts';
import { TerrainWizard } from './wizard.ts';

const CENTER = [-741_485.39, -1_044_032.03] as const;

function setup(over: (url: string) => Uint8Array | Promise<Uint8Array> | undefined = () => undefined) {
  const newId = sequentialIds();
  const editor = new Editor(createEmptyProject(newId, 'Vymyšlený dům'), {
    registry: createCoreRegistry(),
    newId,
  });
  const asked: DownloadRequest[] = [];
  const net = {
    download: async (req: DownloadRequest) => {
      asked.push(req);
      return (await over(req.url)) ?? answer(req.url);
    },
  };
  let changes = 0;
  const w = new TerrainWizard(
    () => editor.model,
    net,
    '2026-12-23',
    () => changes++,
  );
  const insert = () => editor.execute('terrain.create', w.params());
  return { editor, w, asked, insert, changes: () => changes };
}
const dead = () => Promise.reject(Object.assign(new Error('x'), { name: 'TimeoutError' }));

describe('navrh-teren T1a 6: před Enter nebo Stáhnout neodejde žádný dotaz', () => {
  it('psaní, velikost, zaškrtávače ani tažení nic neposílají', () => {
    const { w, asked } = setup();
    w.setText('Riegrovy sady, Praha');
    w.setSize(300);
    w.setWant('photo', false);
    w.moveTo([-741_000, -1_044_000]);
    w.setZero(250);
    void w.download();
    expect(asked).toEqual([]);
  });

  it('po Enter odejde jen hledaný text a výřez mapy; velikost a tažení pak znovu nic', async () => {
    const { w, asked } = setup();
    w.setText('Riegrovy sady, Praha');
    await w.search();
    expect(asked).toHaveLength(4);
    const all = asked.map((r) => decodeURIComponent(r.url.replace(/\+/g, ' '))).join('\n');
    expect(all).toContain('Riegrovy sady, Praha');
    expect(all).not.toContain('Vymyšlený dům');
    w.setSize(100);
    w.moveTo([CENTER[0] + 40, CENTER[1] - 30]);
    w.setSize(300);
    expect(w.grid).not.toBeNull();
    expect(asked).toHaveLength(4);
  });
});

describe('navrh-teren T1a 1: terén z hledaného místa', () => {
  it('hledání, Stáhnout a vložení: 200 m = 10 201 výšek, zdroj ČÚZK 2026, dům ve středu rámečku', async () => {
    const { editor, w, insert } = setup();
    w.setText('Riegrovy sady, Praha');
    await w.search();
    expect(w).toMatchObject({ picked: 0, error: null, busy: false, jobs: [] });
    await w.download();
    expect(w.step).toBe(2);
    expect(w.zero).toBeGreaterThan(200);
    expect(insert()).toMatchObject({ ok: true });
    const { site, project } = editor.model;
    const source = site!.terrain!.sources[0]!;
    expect(source).toMatchObject({ origin: 'cuzk', fetched: '2026-12-23', cols: 101, rows: 101 });
    const [e, n] = toJtsk(project.georef, { x: 0, y: 0 });
    expect([e - CENTER[0], n - CENTER[1]].every((d) => Math.abs(d) < 0.001)).toBe(true);
    expect(project.georef.elevationBpv).toBe(w.zero);
    expect(site!.images).toHaveLength(1);
    editor.undo();
    expect(editor.model.site).toBeUndefined();
  });

  it('projekt s polohou: rámeček je na domě a jeho poloha i ±0,000 zůstanou přesně', async () => {
    const { editor } = setup();
    const georef = { sjtskY: 741_485.123, sjtskX: 1_044_032.456, rotationDeg: 34, elevationBpv: 250.2 };
    editor.execute('project.setGeoreference', georef);
    const w = new TerrainWizard(
      () => editor.model,
      { download: async (r) => answer(r.url) },
      '2026-12-23',
      () => {},
    );
    expect(w.center).not.toBeNull();
    await w.download();
    expect(w.params()?.georef).toEqual(georef);
    w.back();
    w.moveTo([CENTER[0] + 10, CENTER[1]]);
    await w.download();
    expect(w.params()?.georef.sjtskY).toBeCloseTo(-CENTER[0] - 10, 3);
  });

  it('rámeček nejde vytáhnout ze stažené oblasti', async () => {
    const { w } = setup();
    w.setText('Riegrovy sady, Praha');
    await w.search();
    w.moveTo([CENTER[0] + 900, CENTER[1]]);
    expect(w.center![0]).toBeCloseTo(CENTER[0] + 148, 6);
    w.setSize(300);
    expect(w.center![0]).toBeCloseTo(CENTER[0] + 98, 6);
  });
});

describe('navrh-teren T1a 4 a 5: výpadek a místo mimo republiku', () => {
  it('výpadek výšek: hláška, zbytek zůstane, Zkusit znovu dotáhne jen výšky', async () => {
    let up = false;
    const { w, asked, insert } = setup((url) => (url.includes('dmr5g') && !up ? dead() : undefined));
    w.setText('Riegrovy sady, Praha');
    await w.search();
    expect(w.error).toMatchObject({ title: 'Výšky teď nejdou stáhnout', retry: true });
    expect(w.jobs.find((j) => j.key === 'photo')?.state).toBe('ok');
    expect(w.jobs.find((j) => j.key === 'heights')).toMatchObject({
      state: 'fail',
      text: expect.stringContaining('dvakrát'),
    });
    await w.download();
    expect(w.step).toBe(1);
    expect(insert().ok).toBe(false);
    up = true;
    const before = asked.length;
    await w.retry();
    expect(asked).toHaveLength(before + 1);
    expect(w.error).toBeNull();
  });

  it('bez snímku a parcel jde pokračovat', async () => {
    const { w, insert, editor } = setup((url) =>
      url.includes('dmr5g') || url.includes('findAddress') ? undefined : dead(),
    );
    w.setText('Riegrovy sady, Praha');
    await w.search();
    await w.download();
    expect(insert()).toMatchObject({ ok: true });
    expect(editor.model.site).toMatchObject({ parcels: [], images: [] });
  });

  it('mimo republiku: odmítne bez dotazu a nic nejde vložit', async () => {
    const { w, asked, insert } = setup();
    w.setText('300000, 1000000');
    await w.search();
    expect(asked).toEqual([]);
    expect(w.error).toMatchObject({ detail: expect.stringContaining(OUTSIDE), retry: false });
    expect(insert().ok).toBe(false);
  });

  it('hledání bez výsledku a výpadek hledání', async () => {
    const empty = setup((url) =>
      url.includes('findAddress') ? new TextEncoder().encode('{"candidates":[]}') : undefined,
    );
    empty.w.setText('Xyzq');
    await empty.w.search();
    expect(empty.w.error?.title).toBe('Nic jsem nenašel');
    const down = setup(dead);
    down.w.setText('Praha');
    await down.w.search();
    expect(down.w.error).toMatchObject({
      retry: true,
      detail: expect.stringContaining('Projekt se nezměnil'),
    });
  });

  it('odpověď po zavření okna se zahodí', async () => {
    let send: (b: Uint8Array) => void = () => {};
    const { w, changes } = setup((url) =>
      url.includes('findAddress') ? new Promise((r) => (send = r)) : undefined,
    );
    w.setText('Riegrovy sady, Praha');
    const done = w.search();
    w.close();
    const n = changes();
    send(answer('findAddressCandidates'));
    await done;
    expect(changes()).toBe(n);
    expect(w.places).toEqual([]);
  });
});

describe('kontrola rozdílu T1a: hledání po výpadku, ±0,000 a změna projektu při otevřeném okně', () => {
  it('Zkusit znovu po neúspěšném hledání hledá, i když je stažené dřívější místo', async () => {
    let up = true;
    const { w, asked } = setup((url) => (url.includes('findAddress') && !up ? dead() : undefined));
    w.setText('Riegrovy sady, Praha');
    await w.search();
    up = false;
    w.setText('Jiné místo');
    await w.search();
    expect(w.error?.retry).toBe(true);
    up = true;
    const before = asked.length;
    await w.retry();
    expect(decodeURIComponent(asked[before]!.url)).toContain('Jiné místo');
  });

  it('projekt s polohou: posun rámečku nechá zadané ±0,000, jiné místo navrhne nové', async () => {
    const { editor, w } = setup();
    editor.execute('project.setGeoreference', {
      sjtskY: 741_485,
      sjtskX: 1_044_032,
      rotationDeg: 0,
      elevationBpv: 251.35,
    });
    const own = new TerrainWizard(
      () => editor.model,
      { download: async (r) => answer(r.url) },
      '2026-12-23',
      () => {},
    );
    await own.download();
    own.back();
    own.moveTo([CENTER[0] + 5, CENTER[1]]);
    await own.download();
    expect(own.zero).toBe(251.35);
    w.setText('Riegrovy sady, Praha');
    await w.search();
    await w.download();
    expect(w.zero).not.toBe(251.35);
  });

  it('±0,000 zadané v kroku 2 zůstane po Zpět a novém stažení', async () => {
    const { w } = setup();
    w.setText('Riegrovy sady, Praha');
    await w.search();
    await w.download();
    w.setZero(247.123);
    w.back();
    await w.download();
    expect(w.zero).toBe(247.123);
  });

  it('natočení změněné při otevřeném okně se vložením nepřepíše', async () => {
    const { editor, w, insert } = setup();
    w.setText('Riegrovy sady, Praha');
    await w.search();
    await w.download();
    editor.execute('project.setGeoreference', { ...editor.model.project.georef, rotationDeg: 34 });
    expect(insert().ok).toBe(true);
    expect(editor.model.project.georef.rotationDeg).toBe(34);
  });
});
