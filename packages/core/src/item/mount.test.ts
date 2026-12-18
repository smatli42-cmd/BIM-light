// Uložení předmětu jako data (navrh-jednotny-predmet, etapa J1; akceptační list v docs/STAV-predmet.md).
import { describe, expect, it } from 'vitest';
import { itemShape } from './frame.ts';
import { faceOf } from './mount-types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';

const N = 'navrh-jednotny-predmet J1';

/** Dvě skříňky 0–1200 (čelo y = 0, záda y = 600) a pracovní deska přes obě. */
function kitchen(f: Fixture) {
  const cabs = [0, 600].map(
    (x) =>
      f.run('cabinet.create', {
        storeyId: f.storeyId,
        point: { x, y: 0 },
        width: 600,
        height: 870,
        depth: 600,
        plinth: 100,
      })[0]!,
  );
  return { cabs, wt: f.run('worktop.create', { cabinetIds: cabs })[0]! };
}

/** Mikrovlnka na pracovní desce: střed kusu (900, 300). */
const microwave = (f: Fixture) =>
  f.run('item.place', {
    template: 'microwave',
    storeyId: f.storeyId,
    point: { x: 900, y: 500 },
    mount: { kind: 'face' },
  })[0]!;

const table = (f: Fixture, x = 3000) =>
  f.run('cabinet.createTable', {
    storeyId: f.storeyId,
    point: { x, y: 0 },
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
  })[0]!;

const top = (f: Fixture, wt: string) => worktopGeometry(f.model, f.model.worktops[wt]!)!.z1;

describe(`${N}: uložení předmětu jako data`, () => {
  it(`${N} 1: mikrovlnka na pracovní desce – uložení face s hostitelem desky, spodek na horním líci`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const id = microwave(f);
    const it = f.model.items[id]!;
    expect(it.mount).toMatchObject({ kind: 'face', host: { worktop: wt }, side: 'top', angle: 0 });
    expect(it.elevation).toBeCloseTo(top(f, wt), 3);
  });

  it(`${N} 2: posun skříní s deskou posune i mikrovlnku (jde s hostitelem)`, () => {
    const f = fixture();
    const { cabs } = kitchen(f);
    const id = microwave(f);
    f.run('selection.move', { cabinetIds: cabs, vector: { x: 500, y: 200, z: 0 } });
    expect(f.model.items[id]!.point).toEqual({ x: 1400, y: 700 });
    expect(f.model.items[id]!.mount?.kind).toBe('face');
  });

  it(`${N} 3: tiskárna na desce stolu – plocha pod kusem je deska stolu; kus jde se stolem, otočí se s ním`, () => {
    const f = fixture();
    const t = table(f);
    const [id] = f.run('item.place', {
      template: 'printer',
      storeyId: f.storeyId,
      point: { x: 3000, y: 600 },
      mount: { kind: 'face' },
    });
    const m = faceOf(f.model.items[id!]!)!;
    expect(m.host).toEqual({ board: [t, expect.any(String)] });
    expect(f.model.items[id!]!.elevation).toBeCloseTo(750, 3);
    f.run('selection.move', { cabinetIds: [t], vector: { x: 0, y: 1000, z: 0 } });
    expect(f.model.items[id!]!.point.y).toBeCloseTo(1600, 3);
    f.run('cabinet.setTable', { cabinetId: t, height: 800, width: 1400 });
    expect(f.model.items[id!]!.elevation).toBeCloseTo(800, 3);
  });

  it(`${N} 4: digestoř pod horní skříňkou (spodní líc) – horní hrana kusu na spodku skříňky`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 600, height: 720, depth: 350, plinth: 0, elevation: 1500 },
    });
    const [id] = f.run('item.place', {
      template: 'hood',
      storeyId: f.storeyId,
      point: { x: 300, y: 300 },
      mount: { kind: 'face', side: 'bottom' },
    });
    const it = f.model.items[id!]!;
    expect(faceOf(it)?.host).toEqual({ board: [c, expect.any(String)] });
    expect(it.elevation + itemShape(f.model, it)!.height).toBeCloseTo(1500, 3);
  });

  it(`${N} 5: smazaná pracovní deska – kus zůstane volně na místě s hláškou`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const id = microwave(f);
    const r = f.editor.execute('worktop.delete', { worktopIds: [wt] });
    expect(r.ok && r.notes?.join()).toContain('zůstal volně na místě');
    expect(f.model.items[id]!.mount).toBeUndefined();
    expect(f.model.items[id]!.point).toEqual({ x: 900, y: 500 });
  });

  it(`${N} 5b: zmenšený stůl – tiskárna mimo desku zůstane volně s hláškou, nepadá s chybou`, () => {
    const f = fixture();
    const t = table(f);
    const [id] = f.run('item.place', {
      template: 'printer',
      storeyId: f.storeyId,
      point: { x: 4400, y: 600 },
      mount: { kind: 'face' },
    });
    const r = f.editor.execute('cabinet.setTable', { cabinetId: t, width: 800 });
    expect(r.ok && r.notes?.join()).toContain('už neleží na ploše');
    expect(f.model.items[id!]!.mount).toBeUndefined();
  });

  it(`${N} 6: item.update – posun po ploše projde, bod mimo plochu je chyba, výška na ploše je chyba`, () => {
    const f = fixture();
    kitchen(f);
    const id = microwave(f);
    f.run('item.update', { itemId: id, point: { x: 300, y: 500 } });
    expect(faceOf(f.model.items[id]!)).toMatchObject({ u: 300, v: 300 });
    const out = f.editor.execute('item.update', { itemId: id, point: { x: 3000, y: 500 } });
    expect(!out.ok && out.error.message).toContain('mimo plochu');
    const el = f.editor.execute('item.update', { itemId: id, elevation: 1200 });
    expect(!el.ok && el.error.message).toContain('mount { kind: "free" }');
    f.run('item.update', { itemId: id, mount: { kind: 'free' } });
    f.run('item.update', { itemId: id, elevation: 1200 });
    expect(f.model.items[id]!.mount).toBeUndefined();
  });

  it(`${N} 7: item.place na ploše bez plochy pod bodem je chyba`, () => {
    const f = fixture();
    const r = f.editor.execute('item.place', {
      template: 'microwave',
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      mount: { kind: 'face' },
    });
    expect(!r.ok && r.error.message).toContain('Pod předmětem není žádná plocha');
  });

  it(`${N} 8: dotaz item.list vrací uložení, volný kus { kind: "free" }`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const id = microwave(f);
    const [free] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: { x: 5000, y: 0 } });
    const q = f.editor.query('item.list', {});
    const items = (q.ok ? (q.data as { items: { id: string; mount: unknown }[] }).items : []) ?? [];
    const by = Object.fromEntries(items.map((x) => [x.id, x.mount]));
    expect(by[id]).toMatchObject({ kind: 'face', host: { worktop: wt } });
    expect(by[free!]).toEqual({ kind: 'free' });
  });

  it(`${N} 9: kopie stolu s tiskárnou – kopie tiskárny leží na kopii stolu`, () => {
    const f = fixture();
    const t = table(f);
    const [id] = f.run('item.place', {
      template: 'printer',
      storeyId: f.storeyId,
      point: { x: 3000, y: 600 },
      mount: { kind: 'face' },
    });
    f.run('selection.copy', { cabinetIds: [t], itemIds: [id], vectors: [{ x: 0, y: 2000, z: 0 }] });
    const copy = Object.values(f.model.items).find((x) => x.id !== id)!;
    const host = faceOf(copy)!.host as { board: [string, string] };
    expect(host.board[0]).not.toBe(t);
    expect(f.model.cabinets[host.board[0]]).toBeDefined();
    expect(copy.point.y).toBeCloseTo(2000 + f.model.items[id!]!.point.y, 3);
  });

  it(`${N} 10: smazaná první skříňka pod deskou – mikrovlnka na druhé skříňce zůstane na místě a na desce`, () => {
    const f = fixture();
    const { cabs, wt } = kitchen(f);
    const id = microwave(f);
    const at = f.model.items[id]!.point;
    f.run('selection.delete', { cabinetIds: [cabs[0]] });
    expect(f.model.worktops[wt]?.cabinetIds).toEqual([cabs[1]]);
    expect(f.model.items[id]!.point.x).toBeCloseTo(at.x, 3);
    expect(f.model.items[id]!.point.y).toBeCloseTo(at.y, 3);
    expect(faceOf(f.model.items[id]!)?.host).toEqual({ worktop: wt, cabinet: cabs[1] });
  });

  // Připomínka uživatele 2026-12-18: „když pohnu skříní a deska … odjede, tak mikrovlnka je na místě“.
  it(`${N} 11: posun jen skříňky, na které mikrovlnka leží – mikrovlnka jde s ní (myš i příkaz = selection.move)`, () => {
    const f = fixture();
    const { cabs } = kitchen(f);
    const id = microwave(f);
    f.run('selection.move', { cabinetIds: [cabs[1]], vector: { x: 300, y: 200, z: 0 } });
    expect(f.model.items[id]!.point.x).toBeCloseTo(1200, 3);
    expect(f.model.items[id]!.point.y).toBeCloseTo(700, 3);
    expect(faceOf(f.model.items[id]!)?.kind).toBe('face');
  });

  it(`${N} 12: posun jiné skříňky pod deskou – mikrovlnka zůstane na své skříňce`, () => {
    const f = fixture();
    const { cabs } = kitchen(f);
    const id = microwave(f);
    f.run('selection.move', { cabinetIds: [cabs[0]], vector: { x: -500, y: 0, z: 0 } });
    expect(f.model.items[id]!.point).toEqual({ x: 900, y: 500 });
    f.run('selection.move', { cabinetIds: cabs, vector: { x: 0, y: 400, z: 0 } });
    expect(f.model.items[id]!.point.y).toBeCloseTo(900, 3);
  });
});
