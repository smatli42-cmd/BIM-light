// Přihrádky skříně (navrh-editor-skrine 2.3–2.5, E2): dílce z dělení, čela k ose dělení, jen dělení čela,
// zámek ruční úpravy a ruční dílce při přestavbě.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { DOOR_GAP } from './corpus.ts';
import { laidSpaces } from './spaces.ts';
import { editorDims, editorSpaceAt, editorSpaceRects } from './editor-spaces.ts';

const N = 'navrh-editor-skrine E2';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    plinth: 100,
  });
  const get = () => f.model.cabinets[id as string]!;
  return { f, id: id as string, get };
}

describe(N, () => {
  it(`${N} 2.3: svislé dělení = příčka na celou světlost, dvířka v obou dílech potkají osu příčky se spárou`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', hinge: 'right' });
    const c = get();
    const bar = c.boards.find((b) => b.name === 'příčka')!;
    expect([bar.x, bar.thickness, bar.z, bar.width]).toEqual([491, 18, 118, 2000 - 118 - 18]);
    const [l, r] = c.boards.filter((b) => b.role === 'door').sort((a, b) => a.x - b.x);
    expect([l!.x, l!.x + l!.length]).toEqual([0, 500 - DOOR_GAP / 2]);
    expect([r!.x, r!.x + r!.length, r!.hinge]).toEqual([500 + DOOR_GAP / 2, 1000, 'right']);
    expect([l!.z, l!.z + l!.width]).toEqual([100, 2000]);
  });

  it(`${N} 2.3: dělení jen čela (frontOnly) – dvoje dvířka nad sebou bez police mezi nimi`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', frontOnly: true });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door' });
    const c = get();
    expect(c.boards.some((b) => b.role === 'shelfFixed')).toBe(false);
    const [low, high] = c.boards.filter((b) => b.role === 'door').sort((a, b) => a.z - b.z);
    expect(high!.z - (low!.z + low!.width)).toBeCloseTo(DOOR_GAP);
  });

  it(`${N} 2.5: zamčený dílec přestavba nepřepíše, ruční dílec zůstane; odemčení vrátí dílec přihrádce`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 2 });
    const shelf = get().boards.find((b) => b.role === 'shelfAdjustable')!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: shelf.id, z: 700 });
    f.run('cabinet.addBoard', {
      cabinetId: id,
      role: 'filler',
      orientation: 'front',
      length: 50,
      width: 2000,
    });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 3 });
    let c = get();
    expect(c.boards.find((b) => b.id === shelf.id)).toMatchObject({ z: 700, locked: true });
    expect(c.boards.filter((b) => b.role === 'shelfAdjustable')).toHaveLength(3);
    expect(c.boards.filter((b) => b.role === 'filler' && !b.gen)).toHaveLength(1);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: shelf.id, locked: false });
    c = get();
    expect(c.boards.find((b) => b.id === shelf.id)?.locked).toBeUndefined();
    expect(c.boards.find((b) => b.id === shelf.id)?.z).not.toBe(700);
  });

  it(`${N} 2.3: pevná světlost sloupce, zbytek rovnoměrně; sloučení vrátí jednu přihrádku`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 3 });
    f.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 300 });
    const sp = laidSpaces(get()).spaces.map((x) => ({ width: x.rect.x1 - x.rect.x0 }));
    expect(sp[0]?.width).toBeCloseTo(300);
    expect(sp[1]?.width).toBeCloseTo((1000 - 36 - 2 * 18 - 300) / 2);
    expect(sp[2]?.width).toBeCloseTo(sp[1]?.width ?? 0);
    f.run('cabinet.mergeSpace', { cabinetId: id, path: [1] });
    expect(get().boards.some((b) => b.name === 'příčka')).toBe(false);
  });
});

describe(`${N} – pohled editoru`, () => {
  it(`${N} 2.4: kóty čela – šířka, výška a sloupce s číslem světlosti; klik do levé přihrádky ji najde`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 400 });
    const c = get();
    const dims = editorDims(f.model, c);
    expect(dims.find((d) => d.target.kind === 'width')?.value).toBe(1000);
    expect(dims.find((d) => d.target.kind === 'height')?.value).toBe(2000);
    const cols = dims.filter((d) => d.target.kind === 'space').map((d) => d.value);
    expect(cols).toEqual([400, 1000 - 36 - 18 - 400]);
    const [left] = editorSpaceRects(f.model, c);
    const mid = { x: (left!.a.x + left!.b.x) / 2, y: (left!.a.y + left!.b.y) / 2 };
    expect(editorSpaceAt(f.model, c, mid)).toEqual([0]);
  });
});

describe(`${N} – ukázka`, () => {
  it(`${N}: scéna editor-skrine – skříň A20 se třemi sloupci, dvoje dvířka nad sebou, sloupec 450 se zásuvkami`, () => {
    const m = buildSample(findSample('editor-skrine')!, sequentialIds());
    const a20 = Object.values(m.cabinets).find((c) => c.mark === 'A20')!;
    const sp = laidSpaces(a20).spaces;
    expect(sp).toHaveLength(5);
    expect(sp.at(-1)!.rect.x1 - sp.at(-1)!.rect.x0).toBeCloseTo(450);
    expect(a20.boards.filter((b) => b.role === 'door')).toHaveLength(3);
    expect(a20.boards.filter((b) => b.role === 'drawerFront')).toHaveLength(3);
  });
});

describe(`${N} – kontrola rozdílu`, () => {
  it(`${N}: stará skříň bez přihrádek (dílce bez klíče) se při prvním dělení nezdvojí`, () => {
    const { f, id, get } = cab();
    const c = get();
    const legacy = { ...c, boards: c.boards.map(({ gen: _g, ...b }) => b) };
    delete (legacy as { spaces?: unknown }).spaces;
    f.editor.load({ ...f.model, cabinets: { ...f.model.cabinets, [id]: legacy } });
    const before = get().boards.length;
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    expect(get().boards.length).toBe(before + 1);
  });

  it(`${N}: smazaná police se přestavbou nevrátí; nový obsah přihrádky ji vrátí`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 2 });
    const shelf = get().boards.find((b) => b.role === 'shelfAdjustable')!;
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [shelf.id] });
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1100 });
    expect(get().boards.filter((b) => b.role === 'shelfAdjustable')).toHaveLength(1);
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 2 });
    expect(get().boards.filter((b) => b.role === 'shelfAdjustable')).toHaveLength(2);
  });

  it(`${N}: přihrádky, které se nevejdou (12 sloupců v úzké skříni), příkaz odmítne`, () => {
    const { f, id } = cab();
    f.run('cabinet.setCorpus', { cabinetId: id, width: 400 });
    expect(() => f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 12 })).toThrow(
      /nevejdou/,
    );
  });

  it(`${N}: přejmenování dílce ho nezamkne a název přestavbu přežije`, () => {
    const { f, id, get } = cab();
    const side = get().boards.find((b) => b.gen === 'side-l')!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: side.id, name: 'bok u zdi' });
    f.run('cabinet.setCorpus', { cabinetId: id, height: 2100 });
    const b = get().boards.find((x) => x.id === side.id)!;
    expect([b.locked, b.name, b.width]).toEqual([undefined, 'bok u zdi', 2100]);
  });

  it(`${N}: řady s dvířky uvnitř sloupce – horní dvířka k ose pevné police, spára 3 mm, šířka sloupce`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [1], dir: 'rows' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1, 0], front: 'doors' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1, 1], front: 'door' });
    const c = get();
    const shelf = c.boards.find((b) => b.role === 'shelfFixed')!;
    const axis = shelf.z + shelf.thickness / 2;
    const doors = c.boards.filter((b) => b.role === 'door');
    const top = doors.filter((d) => d.z > axis);
    const low = doors.find((d) => d.z < axis)!;
    expect(top).toHaveLength(2);
    expect(top[0]!.z).toBeCloseTo(axis + DOOR_GAP / 2);
    expect(low.z + low.width).toBeCloseTo(axis - DOOR_GAP / 2);
    // Naložená dvířka vedle otevřeného sloupce překryjí celou příčku (připomínka uživatele 2026-12-11 / 2).
    expect([low.x, low.x + low.length]).toEqual([491, 1000]);
  });
});

describe('připomínka uživatele 2026-12-11 / 5 – zásuvky', () => {
  const Z = 'připomínka 5';
  it(`${Z}: zásuvky × 3 – tři čela se spárou přes celé čelo, každá zásuvka bočnice, dno a záda na výsuvu`, () => {
    const { f, id, get } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 3, shelves: 2 });
    const c = get();
    const fr = c.boards.filter((b) => b.role === 'drawerFront').sort((a, b) => a.z - b.z);
    expect(fr).toHaveLength(3);
    expect(fr[0]!.z).toBe(100);
    expect(fr[2]!.z + fr[2]!.width).toBeCloseTo(2000);
    expect(fr[1]!.z - (fr[0]!.z + fr[0]!.width)).toBeCloseTo(DOOR_GAP);
    expect([fr[0]!.x, fr[0]!.length]).toEqual([0, 1000]);
    const box = c.boards.filter((b) => b.role === 'drawerBox');
    expect(box).toHaveLength(12);
    // Vnitřek zásuvky: police přihrádky se nevyrobí; bočnice 13 mm od boku korpusu (výsuv).
    expect(c.boards.filter((b) => b.role === 'shelfAdjustable')).toHaveLength(0);
    const left = box.filter((b) => b.name.includes('bočnice levá')).sort((a, b) => a.z - b.z);
    expect(left[0]!.x).toBe(18 + 13);
    expect(left[0]!.length % 50).toBe(0);
    const q = f.editor.query('cabinet.spaces', { cabinetId: id });
    expect(q.ok && (q.data as { spaces: { drawers: number }[] }).spaces[0]!.drawers).toBe(3);
  });

  it(`${Z}: zásuvek víc, než se vejde do výšky, příkaz odmítne`, () => {
    const { f, id } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', count: 8 });
    expect(() =>
      f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 8 }),
    ).toThrow(/zásuv/);
  });
});

describe('připomínka uživatele 2026-12-11 / 2 – druhy pantů', () => {
  const P = 'připomínka 2';
  const two = (overlay: string) => {
    const r = cab();
    r.f.run('cabinet.splitSpace', { cabinetId: r.id, path: [], dir: 'cols' });
    for (const path of [[0], [1]])
      r.f.run('cabinet.setSpace', { cabinetId: r.id, path, front: 'door', overlay });
    const [l, rr] = r
      .get()
      .boards.filter((b) => b.role === 'door')
      .sort((a, b) => a.x - b.x);
    return { ...r, l: l!, r: rr! };
  };

  it(`${P}: naložený (výchozí) – přes celý bok, na sdílené příčce k ose; čelo před korpusem`, () => {
    const { l, r } = two('full');
    expect([l.x, l.x + l.length]).toEqual([0, 500 - DOOR_GAP / 2]);
    expect([r.x + r.length, l.z, l.z + l.width, l.y]).toEqual([1000, 100, 2000, 0]);
    expect(l.overlay).toBe('full');
  });

  it(`${P}: polonaložený – každé čelo přes půl boku i půl příčky`, () => {
    const { l, r } = two('half');
    expect([l.x, l.x + l.length]).toEqual([9, 500 - DOOR_GAP / 2]);
    expect([r.x, r.x + r.length]).toEqual([500 + DOOR_GAP / 2, 991]);
    expect([l.z, l.z + l.width]).toEqual([109, 1991]);
  });

  it(`${P}: vložený – mezi boky a příčkou se spárou 3 mm, v otvoru korpusu (korpus od čela, police za dvířky)`, () => {
    const { f, id, get, l, r } = two('inset');
    expect([l.x, l.x + l.length]).toEqual([18 + DOOR_GAP, 491 - DOOR_GAP]);
    expect([r.x, r.x + r.length]).toEqual([509 + DOOR_GAP, 1000 - 18 - DOOR_GAP]);
    expect([l.z, l.z + l.width]).toEqual([118 + DOOR_GAP, 2000 - 18 - DOOR_GAP]);
    const side = get().boards.find((b) => b.gen === 'side-l')!;
    expect([side.y, l.y]).toEqual([0, 0]);
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], shelves: 1 });
    const shelf = get().boards.find((b) => b.role === 'shelfAdjustable')!;
    expect(shelf.y).toBeGreaterThanOrEqual(l.y + l.thickness);
    const q = f.editor.query('cabinet.spaces', { cabinetId: id });
    expect(q.ok && (q.data as { spaces: { overlay: string }[] }).spaces[0]!.overlay).toBe('inset');
  });
});

describe('připomínka 5 – zásuvky (kontrola rozdílu)', () => {
  it('připomínka 5: korpus každé zásuvky leží ve výšce svého čela (naložené čelo přes dno a strop)', () => {
    const { f, id, get } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 4 });
    const c = get();
    const fronts = c.boards.filter((b) => b.role === 'drawerFront').sort((a, b) => a.z - b.z);
    for (let i = 0; i < fronts.length; i++) {
      const fr = fronts[i]!;
      const side = c.boards.find((b) => b.gen?.endsWith(`:${i}:bočnice levá`))!;
      expect(side.z).toBeGreaterThanOrEqual(fr.z);
      expect(side.z + side.width).toBeLessThanOrEqual(fr.z + fr.width);
    }
  });

  it('připomínka 5: zásuvky v přihrádce, kam se korpus zásuvky nevejde (úzká), příkaz odmítne', () => {
    const { f, id } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 80 });
    expect(() => f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers' })).toThrow(
      /korpus zásuvky/,
    );
  });
});

describe('připomínka uživatele 2026-12-11 / 6 – zámek ikonou', () => {
  it('připomínka 6: locked = true zamkne dílec z přihrádek bez úpravy; přestavba ho nepřepíše', () => {
    const { f, id, get } = cab();
    const side = get().boards.find((b) => b.gen === 'side-l')!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: side.id, locked: true });
    f.run('cabinet.setCorpus', { cabinetId: id, height: 2100 });
    const b = get().boards.find((x) => x.id === side.id)!;
    expect([b.locked, b.width]).toEqual([true, side.width]);
  });
});

