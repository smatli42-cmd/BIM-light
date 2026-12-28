// AI scénář parapetu (STAV-okna-dvere, Rozhodl Code 52): parapet se všude měří od úrovně podlaží jako Sill
// Height v Revitu – v příkazech, v dotazech pro AI, v kartě prvku i v info boxu (ten čte element.info).
// Stěna s odsazeným spodkem ukáže rozdíl proti staré míře „od spodku stěny“.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  sill: number;
}

function raisedWall() {
  const c = start();
  const wallId = must(room(c)[1]);
  c.ai.call('wall.setHeight', {
    wallIds: [wallId],
    height: { baseOffset: 500, top: { kind: 'height', value: 3000 } },
  });
  const sill = (id: string) => c.ai.call<Row>('element.info', { elementId: id }).sill;
  const listed = (q: string, id: string) => must(c.ai.call<Row[]>(q, {}).find((r) => r.id === id)).sill;
  return { c, wallId, sill, listed };
}

describe('AI scénář: parapet od úrovně podlaží', () => {
  it('STAV-okna-dvere Rozhodl Code 52: otvor – zadaný parapet = výška nad podlažím v kartě, opening.list i v posunu hrany', () => {
    const { c, wallId, sill, listed } = raisedWall();
    const [o] = c.ai.call<string[]>('opening.create', {
      wallId,
      offset: 2000,
      width: 1000,
      height: 1200,
      sill: 900,
    });
    const id = must(o);
    expect(sill(id)).toBe(900);
    expect(listed('opening.list', id)).toBe(900);
    c.ai.call('opening.update', { openingIds: [id], sill: 1100 });
    expect(sill(id)).toBe(1100);
    // Spodní hrana nad ±0,000 = podlaží (0) + parapet, ne spodek stěny (500) + parapet.
    expect(c.ai.call<{ bottom: number }>('element.info', { elementId: id }).bottom).toBe(1100);
    // Posun spodní hrany v řezu (z nad ±0,000) dá parapet od podlaží; nadpraží stojí.
    c.ai.call('element.setEdgeLevel', { elementId: id, edge: 'bottom', z: 800 });
    expect(sill(id)).toBe(800);
  });

  it('STAV-okna-dvere Rozhodl Code 52: okno – window.place, window.list měří od podlaží, pod spodek stěny nejde', () => {
    const { c, wallId, sill, listed } = raisedWall();
    const [w] = c.ai.call<string[]>('window.place', {
      wallId,
      template: 'okno-1k',
      center: { x: 3000, y: 4000 },
      sill: 1000,
    });
    const id = must(w);
    expect(sill(id)).toBe(1000);
    expect(listed('window.list', id)).toBe(1000);
    // Pod spodek stěny (500) parapet nejde.
    expect(() => c.ai.call('opening.update', { openingIds: [id], sill: 300 })).toThrow(/spodkem stěny/);
  });

  it('STAV-okna-dvere Rozhodl Code 52 / nález 2026-12-28: změna spodku stěny okno ani dveře neposune', () => {
    const c = start();
    const wallId = must(room(c)[1]);
    const height = (baseOffset: number, value: number) =>
      c.ai.call('wall.setHeight', {
        wallIds: [wallId],
        height: { baseOffset, top: { kind: 'height', value } },
      });
    height(0, 3000);
    const make = (offset: number, sill: number, h: number) =>
      must(c.ai.call<string[]>('opening.create', { wallId, offset, width: 900, height: h, sill })[0]);
    const [win, door] = [make(400, 900, 1200), make(2000, 0, 2000)];
    const sills = () => [win, door].map((id) => c.ai.call<Row>('element.info', { elementId: id }).sill);
    // Spodek o 100 níž, vršek stojí: okno i dveře zůstanou.
    height(-100, 3100);
    expect(sills()).toEqual([900, 0]);
    // Zpátky a znovu: žádný posun se nesčítá.
    height(0, 3000);
    expect(sills()).toEqual([900, 0]);
    // Spodek o 150 výš: okno stojí, dveře by vyčnívaly dolů, sednou si na spodek stěny.
    height(150, 2850);
    expect(sills()).toEqual([900, 150]);
    // Tažení spodku v řezu je stejný příkaz.
    c.ai.call('element.setEdgeLevel', { elementId: wallId, edge: 'bottom', z: -200 });
    expect(sills()).toEqual([900, 150]);
    // Vršek klesne na 1 900: okno vysoké 1 200 by vyčnívalo nahoru, sjede jen o přesah na 700.
    height(-300, 2200);
    expect(sills()[0]).toBe(700);
  });
});
