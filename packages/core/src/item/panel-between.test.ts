// Panel mezi skříněmi a řada panelů (docs/STAV-nabytek-atyp.md, akceptační list „Čalouněný panel“ 5–6).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import { panelRows, supportRows } from '../furniture/panel-rows.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { board, boxIn, cabinet, panel } from '../testing/panel.ts';
import { faceEdges } from './face-edges.ts';
import { fieldsThatFit } from './face-fields.ts';
import { itemShape } from './frame.ts';
import { faceOf } from './mount-types.ts';
import { clashesOfPanel } from './panel-clash.ts';

const N = 'STAV-nabytek-atyp / panel';

describe(`${N} 5: mezi dvěma skříněmi`, () => {
  const pair = (f: Fixture, gap = 700) => [cabinet(f, 0), cabinet(f, 800 + gap)] as const;

  it(`${N} 5: sedák převezme šířku mezery, výška sedu je horní líc`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b], level: 450 }, { height: 480, thickness: 80 });
    const k = boxIn(f, id, a);
    expect(k.x).toEqual([802, 1498]);
    expect(k.z).toEqual([370, 450]);
    expect(k.y[1]! - k.y[0]!).toBeCloseTo(480, 0);
    expect(f.model.items[id]!.params.width).toBe(696);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N} 5: posun skříně sedák přizpůsobí; mezera mimo míry ho nechá a ohlásí`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    f.run('selection.move', { cabinetIds: [b], vector: { x: 200, y: 0, z: 0 } });
    expect(f.model.items[id]!.params.width).toBe(896);
    const r = f.editor.execute('selection.move', { cabinetIds: [b], vector: { x: 9000, y: 0, z: 0 } });
    expect(r.ok && r.notes?.join()).toMatch(/už mezi skříněmi nesedí/);
    expect(f.model.items[id]!.mount?.kind).toBe('between');
  });

  it(`${N} 5: opěrák mezi skříněmi stojí u zad ve zvolené výšce`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [b, a], pose: 'back', level: 500 }, { height: 300 });
    const k = boxIn(f, id, a);
    expect(k.x).toEqual([802, 1498]);
    expect(k.z).toEqual([500, 800]);
    expect(k.y[1]).toBeCloseTo(500, 0);
  });

  it(`${N} 5: chyby – mezera není, výška bez boku, pevná šířka nesedí`, () => {
    const f = fixture();
    const [a, b] = pair(f, 700);
    const c = cabinet(f, 2300);
    expect(() => panel(f, { kind: 'between', cabinets: [b, c] })).toThrow(/žádná mezera/);
    expect(() => panel(f, { kind: 'between', cabinets: [a, b], level: 1400 })).toThrow(/bok, na kterém/);
    expect(() => panel(f, { kind: 'between', cabinets: [a, b], fit: 'none' })).toThrow(/užší než mezera/);
    expect(() =>
      f.run('item.place', { template: 'chair', mount: { kind: 'between', cabinets: [a, b] } }),
    ).toThrow(/cushionPanel/);
  });

  it(`${N} 5: otočit jde sedák jen se skříněmi, samotný zůstane na místě`, () => {
    const f = fixture();
    const [a, b] = [cabinet(f, 0), cabinet(f, 1500)];
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    const before = f.model.items[id];
    const alone = f.editor.execute('item.rotate90', { itemIds: [id] });
    expect(!alone.ok && alone.error.message).toContain('vyber i skříně');
    f.editor.execute('selection.transform', { itemIds: [id], rotate: { center: { x: 0, y: 0 }, angle: 90 } });
    expect(f.model.items[id]).toEqual(before);
    f.run('item.rotate90', { itemIds: [id], cabinetIds: [a, b] });
    expect(f.model.items[id]).toMatchObject({ rotation: 90, mount: before!.mount });
  });

  it(`${N} 5: uvolněný sedák zůstane ležet tam, kde byl; volně ho jde i postavit`, () => {
    const f = fixture();
    const [a, b] = [cabinet(f, 0), cabinet(f, 1500)];
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    const box = boxIn(f, id, a);
    f.run('item.update', { itemId: id, mount: { kind: 'free' } });
    expect(f.model.items[id]).toMatchObject({ laid: { kind: 'lie' } });
    expect(f.model.items[id]!.mount).toBeUndefined();
    expect(boxIn(f, id, a)).toEqual(box);
    f.run('item.update', { itemId: id, mount: { kind: 'free', pose: 'stand' } });
    expect(f.model.items[id]!.laid).toBeUndefined();
    const { z } = boxIn(f, id, a);
    expect(z[1]! - z[0]!).toBeCloseTo(400, 0);
    f.run('item.update', { itemId: id, mount: { kind: 'free', pose: 'lie' } });
    f.run('item.update', {
      itemId: id,
      mount: { kind: 'face', host: { board: [a, board(f, a, 'bok pravý').id] } },
    });
    expect(f.model.items[id]!.laid).toBeUndefined();
  });

  it(`${N} 5: smazaná skříň – sedák zůstane s poslední mírou, kontrola ho hlásí, položit ho jde na korpus`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    const was = f.model.items[id]!;
    f.run('selection.delete', { cabinetIds: [b] });
    const now = f.model.items[id]!;
    expect(now).toEqual({ ...was, mount: { ...was.mount, cabinets: [a, null] } });
    expect(checkIntegrity(f.model)).toEqual([]);
    expect(clashesOfPanel(f.model, id).map((x) => x.message)).toEqual([
      expect.stringContaining('skříň vedle něj byla smazaná'),
    ]);
    f.run('item.update', {
      itemId: id,
      mount: { kind: 'face', host: { board: [a, board(f, a, 'strop').id] } },
    });
    expect(boxIn(f, id, a).z).toEqual([900, 960]);
  });

  it(`${N} 5: v mezeře je jeden sedák a jeden opěrák; opěrák se postaví na výšku sedu`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const first = panel(f, { kind: 'between', cabinets: [a, b], level: 420 });
    const back = panel(f, { kind: 'between', cabinets: [b, a], pose: 'back' });
    expect(f.model.items[back]!.mount).toMatchObject({ level: 420 });
    const second = panel(f, { kind: 'between', cabinets: [b, a], level: 440 });
    expect(f.model.items[first]).toBeUndefined();
    expect(Object.keys(f.model.items).sort()).toEqual([back, second].sort());
  });

  it(`${N} 5: přepsaná šířka přestane jít z mezery, fit width ji vrátí`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    f.run('item.update', { itemId: id, params: { width: 690 } });
    expect(f.model.items[id]).toMatchObject({ params: { width: 690 }, mount: { fit: 'none' } });
    f.run('item.update', { itemId: id, mount: { kind: 'between', fit: 'width' } });
    expect(f.model.items[id]!.params.width).toBe(696);
  });

  it(`${N} 5: sedák ze tří polí má pod sebou jednu desku a ve výpisu tři pole`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    f.run('item.update', { itemId: id, params: { cols: 3 } });
    const it = f.model.items[id]!;
    expect(it.params).toMatchObject({ cols: 3, width: 232, joined: true });
    expect(boxIn(f, id, a).x).toEqual([802, 1498]);
    expect(itemShape(f.model, it)!.boxes.filter((x) => x.role === 'board')).toHaveLength(1);
    expect(panelRows(f.model, [it])).toMatchObject([{ count: 3, length: 232, thickness: 42 }]);
    expect(supportRows(f.model, [it]).map((x) => x.name)).toContain(
      'Společná deska čalouněného panelu 696 × 400 × 18',
    );
  });
});

describe(`${N} 6: opakování`, () => {
  const small = { width: 200, height: 200 };

  it(`${N} 6: mřížka 2 × 2 je jeden kus souměrně podle osy boku, jeden krok Zpět, ve výpisu 4 kusy`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const side = board(f, cab, 'bok pravý');
    const steps = f.editor.history.length;
    const ids = f.run('item.place', {
      ...{ template: 'cushionPanel', params: small },
      mount: { kind: 'face', host: { board: [cab, side.id] } },
      array: { cols: 2, rows: 2, gap: [20, 20] },
    });
    expect(ids).toHaveLength(1);
    const it = f.model.items[ids[0]!]!;
    expect(it.params).toMatchObject({ cols: 2, rows: 2, gap: 20, width: 200 });
    const k = boxIn(f, it.id, cab);
    const mid = side.y + side.length / 2;
    expect([k.y[0], k.y[1]]).toEqual([mid - 210, mid + 210]);
    expect(k.z).toEqual([240, 660]);
    expect(panelRows(f.model, [it])).toMatchObject([{ count: 4, length: 200, width: 200, thickness: 60 }]);
    expect(itemShape(f.model, it)!.boxes.filter((x) => x.role === 'board')).toHaveLength(4);
    expect(f.editor.history.length).toBe(steps + 1);
  });

  it(`${N} 6: item.array bez rozteče dá stejné mezery; co se nevejde, je chyba; otočený panel počítá při pohledu`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const top = board(f, cab, 'strop');
    const id = panel(f, { kind: 'face', host: { board: [cab, top.id] } }, small);
    expect(f.run('item.array', { itemId: id, cols: 3 })).toEqual([]);
    const gap = (top.length - 600) / 4;
    expect(f.model.items[id]!.params.gap).toBeCloseTo(gap, 1);
    expect(boxIn(f, id, cab).x[0]).toBeCloseTo(top.x + gap, 0);
    expect(boxIn(f, id, cab).x[1]).toBeCloseTo(top.x + top.length - gap, 0);
    expect(() => f.run('item.array', { itemId: id, cols: 9 })).toThrow(/nevejde/);
    expect(() => f.run('item.array', { itemId: id, cols: 2, rows: 2, gap: [10, 40] })).toThrow(
      /jednu mezeru/,
    );
    const g = fixture();
    const c = cabinet(g, 0);
    const host = { board: [c, board(g, c, 'bok pravý').id] };
    const turned = panel(g, { kind: 'face', host, angle: 90 }, { width: 200, height: 100 });
    g.run('item.array', { itemId: turned, cols: 3, gap: [10, 10] });
    expect(g.model.items[turned]!.params).toMatchObject({ cols: 1, rows: 3 });
    const k = boxIn(g, turned, c);
    expect([k.y[1]! - k.y[0]!, k.z[1]! - k.z[0]!]).toEqual([320, 200]);
  });

  it(`${N} 6: přidané pole nehne levým horním rohem, na menší desce pole ubere`, () => {
    const f = fixture();
    const [a, b] = [cabinet(f, 0), cabinet(f, 2000, { height: 450 })];
    const host = (c: string) => ({ board: [c, board(f, c, 'bok pravý').id] });
    const id = panel(f, { kind: 'face', host: host(a), edges: { left: 30, top: 40 } }, small);
    const was = faceEdges(f.model, f.model.items[id]!, faceOf(f.model.items[id]!)!)!;
    f.run('item.update', { itemId: id, params: { cols: 2, rows: 3 } });
    const it = () => f.model.items[id]!;
    const now = faceEdges(f.model, it(), faceOf(it())!)!;
    expect([now.left, now.top]).toEqual([was.left, was.top]);
    expect(fieldsThatFit(f.model, it(), faceOf(it())!)).toEqual({ cols: 2, rows: 4 });
    f.run('item.update', { itemId: id, mount: { kind: 'face', host: host(b) } });
    expect(it().params).toMatchObject({ cols: 2, rows: 2 });
  });

  it(`${N} 6: Vyplnit desku nahradí dřívější panely na téže straně`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const side = board(f, cab, 'bok pravý');
    const mount = { kind: 'face', host: { board: [cab, side.id] } };
    const [old, inner] = [panel(f, mount, small), panel(f, { ...mount, side: 'left' }, small)];
    const id = panel(f, { ...mount, edges: { left: 0, top: 0 } }, small);
    f.run('item.fillFace', { itemId: id, gap: 10 });
    expect(f.model.items[old]).toBeUndefined();
    expect(f.model.items[inner]).toBeDefined();
    expect(f.model.items[id]!.params).toMatchObject({ cols: 2, rows: 4, gap: 10 });
    const e = faceEdges(f.model, f.model.items[id]!, faceOf(f.model.items[id]!)!)!;
    expect([e.left - e.right, e.top - e.bottom].map((v) => Math.round(v) || 0)).toEqual([0, 0]);
  });

  it(`${N} 6: souměrný protějšek na boku i na druhých dvířkách; na ose je chyba`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const side = { kind: 'face', host: { board: [cab, board(f, cab, 'bok pravý').id] } };
    const mid = panel(f, side, small);
    expect(() => f.run('item.mirrorOnFace', { itemId: mid })).toThrow(/na ose plochy/);
    f.run('item.update', { itemId: mid, mount: { ...side, edges: { left: 10 }, angle: 0 } });
    const [twin] = f.run('item.mirrorOnFace', { itemId: mid });
    const edges = (id: string) => faceEdges(f.model, f.model.items[id]!, faceOf(f.model.items[id]!)!)!;
    expect(edges(twin!).right).toBeCloseTo(10);
    const doors = f.model.cabinets[cab]!.boards.filter((x) => x.role === 'door');
    const on = panel(
      f,
      { kind: 'face', host: { board: [cab, doors[0]!.id] }, edges: { left: 20 }, angle: 0 },
      small,
    );
    const [other] = f.run('item.mirrorOnFace', { itemId: on });
    expect(faceOf(f.model.items[other!]!)!.host).toEqual({ board: [cab, doors[1]!.id] });
    expect(edges(other!).right).toBeCloseTo(20);
  });
});

describe('základ 4: zastaralé výsledky / panel mezi skříněmi', () => {
  it('panel, který do mezery už nesedí, drží vazbu i po posunu a otočení celé dvojice', () => {
    const f = fixture();
    const [a, b] = [cabinet(f, 0), cabinet(f, 1500)];
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    f.run('selection.move', { cabinetIds: [b], vector: { x: 9000, y: 0, z: 0 } });
    const all = { cabinetIds: [a, b], itemIds: [id] };
    f.run('selection.move', { ...all, vector: { x: 500, y: 300, z: 0 } });
    expect(f.model.items[id]!.mount?.kind).toBe('between');
    f.run('selection.transform', { ...all, rotate: { center: { x: 0, y: 0 }, angleDeg: 90 } });
    expect(f.model.items[id]!.mount?.kind).toBe('between');
    // I když jedna ze skříní už není: vazba čeká na novou.
    f.run('selection.delete', { cabinetIds: [b] });
    f.run('selection.move', { cabinetIds: [a], itemIds: [id], vector: { x: 500, y: 300, z: 0 } });
    expect(f.model.items[id]!.mount?.kind).toBe('between');
    // Panel posunutý sám se od skříní uvolní jako dřív.
    f.run('selection.move', { itemIds: [id], vector: { x: 0, y: 4000, z: 0 } });
    expect(f.model.items[id]!.mount?.kind).not.toBe('between');
  });
});
