// Společný sokl a boky na podlaze (navrh-nozky 6.1, připomínka uživatele 2026-12-22): dvě varianty konců,
// skutečný výřez v bocích, žádné protínání dílců ve všech druzích řad a návrat boků po odebrání soklu.
import { describe, expect, it } from 'vitest';
import { contentHash } from '../atyp-library/content-hash.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { cabinetParts } from '../cabinet/parts.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Board } from '../cabinet/types.ts';
import { SIDE_SOCKET } from '../samples/item-template-defs.ts';
import { cabinetTypeKeys } from '../furniture/type-key.ts';
import { plinthEndsMatter } from './side-cuts.ts';
import {
  BACK,
  LEFT,
  lineOf,
  overlaps,
  RIGHT,
  room,
  STRAIGHT,
  type Line,
  type Place,
  type PlinthKind,
} from './rows-fixture.ts';

const P = 'navrh-nozky 6.1';
const THREE: readonly Place[] = [...STRAIGHT, [1800, 0, 0, 900]];
const board = (l: Line, i: number, gen: string) =>
  l.cab(l.ids[i] as string).boards.find((b) => b.gen === gen) as Board;
/** „u0–u1×v“ výřezu pro sokl, „↑z“ zkrácený bok, „–“ bok beze změny. */
const cutOf = (b: Board): string => {
  if (b.floorZ !== undefined) return `↑${b.z}`;
  const cs = (b.cutouts ?? []).filter((c) => c.joint);
  return cs.length ? cs.map((c) => `${c.x - c.width / 2}–${c.x + c.width / 2}×${c.depth}`).join('+') : '–';
};
const cuts = (l: Line) =>
  l.ids.map((_, i) => ['side-l', 'side-r'].map((g) => cutOf(board(l, i, g))).join(' '));
const rail = (l: Line, gen = 'shared:plinth') => {
  const p = l.cab(l.plinth);
  const b = p.boards.find((x) => x.gen === gen) as Board;
  return { x0: p.position.x + b.x, x1: p.position.x + b.x + b.length, y: p.position.y + b.y };
};

const hits = (l: Line) => overlaps(l.f.model, [...l.ids, l.plinth]);

describe('společný sokl a boky na podlaze', () => {
  it(`${P} / 1: přes celou délku – lišta 2700 od líce po líc, všechny boky mají vpředu dole výřez 16 × 100`, () => {
    const l = lineOf('recessed', THREE);
    expect(rail(l)).toMatchObject({ x0: 0, x1: 2700 });
    expect(cuts(l)).toEqual(Array(3).fill('0–16×100 0–16×100'));
  });

  it(`${P} / 2: mezi krajní boky – krajní boky celé k podlaze, lišta 18–2682 v jednom kuse, vnitřní boky s výřezem`, () => {
    const l = lineOf('recessed', THREE, { ends: 'between' });
    expect(rail(l)).toMatchObject({ x0: 18, x1: 2682 });
    expect(l.cab(l.plinth).boards).toHaveLength(1);
    expect(cuts(l)).toEqual(['– 0–16×100', '0–16×100 0–16×100', '0–16×100 –']);
  });

  const SHAPES: readonly (readonly [string, readonly Place[]])[] = [
    ['rovná řada', THREE],
    ['L', [...STRAIGHT, RIGHT]],
    ['U', [LEFT, ...STRAIGHT, RIGHT]],
    ['ostrůvek zády k sobě', [...STRAIGHT, ...BACK]],
  ];
  const KINDS: readonly PlinthKind[] = ['recessed', 'flush', 'legs'];
  it.each(
    SHAPES.flatMap(([name, places]) =>
      KINDS.flatMap((kind) =>
        (['full', 'between'] as const).flatMap((ends) =>
          (['auto', 'around'] as const).map((returns) => ({ name, places, kind, ends, returns })),
        ),
      ),
    ),
  )(
    `${P} / 3, 6: dílce se neprotínají – $name, sokl $kind, konce $ends, vratky $returns`,
    ({ kind, places, ends, returns }) => {
      const l = lineOf(kind, places, { ends, returns });
      expect(hits(l)).toEqual([]);
      expect(cabinetClashes(l.f.model)).toEqual([]);
    },
  );

  it(`${P} / 3: líc lišty zůstává v líci korpusu; zapuštěná o 40 nemá před sebou patku boku`, () => {
    const l = lineOf('recessed', THREE);
    expect(rail(l).y).toBe(board(l, 0, 'side-l').y);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, overhang: 40 });
    expect(cuts(l)[0]).toBe('0–56×100 0–56×100');
    expect(hits(l)).toEqual([]);
  });

  it(`${P} / 4: přepnutí je jeden krok Zpět a po odebrání soklu se boky vrátí`, () => {
    const l = lineOf('recessed', THREE);
    const full = cuts(l);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, ends: 'between' });
    expect(cuts(l)).not.toEqual(full);
    l.f.editor.undo();
    expect(cuts(l)).toEqual(full);
    l.f.run('assembly.removeSharedPart', { ids: [l.plinth] });
    expect(cuts(l)).toEqual(Array(3).fill('– –'));
    expect(board(l, 0, 'side-l')).toMatchObject({ z: 0, width: 820 });
    expect(board(l, 0, 'plinth')).toMatchObject({ x: 18, length: 864 });
  });

  it(`${P} / 4: kus vyjmutý ze sestavy a sestava rozpuštěná mají boky v původním tvaru`, () => {
    const l = lineOf('recessed', THREE, { returns: 'both' });
    expect(cuts(l)[0]).toBe('↑100 0–16×100');
    l.f.run('assembly.dissolve', { assemblyId: l.aid });
    expect(cuts(l)).toEqual(Array(3).fill('– –'));
    expect(board(l, 0, 'side-l')).toMatchObject({ z: 0, width: 820 });
  });

  it(`${P} / 4: ruční výřez v boku přepnutí ani zkrácení boku neposune a výřez pro sokl ručně smazat nejde`, () => {
    const l = lineOf('recessed', THREE);
    const at = { cabinetId: l.ids[0], boardId: board(l, 0, 'side-l').id };
    l.f.run('cutout.add', { ...at, shape: 'circle', x: 300, y: 400, width: 60 });
    const own = () => {
      const b = board(l, 0, 'side-l');
      return b.z + (b.cutouts?.find((c) => !c.joint)?.y ?? NaN);
    };
    l.f.run('assembly.updateSharedPart', { id: l.plinth, returns: 'both' });
    expect([cutOf(board(l, 0, 'side-l')), own()]).toEqual(['↑100', 400]);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, returns: 'none' });
    expect([cutOf(board(l, 0, 'side-l')), own()]).toEqual(['0–16×100', 400]);
    expect(() => l.f.run('cutout.remove', { ...at, cutoutId: 'sokl1' })).toThrow('soklu');
  });

  it(`${P} / 4: ruční výřez ve zkráceném i zamčeném boku drží místo i po změně korpusu a odebrání soklu`, () => {
    for (const locked of [false, true]) {
      const l = lineOf('recessed', THREE, { returns: 'both' });
      const at = { cabinetId: l.ids[0], boardId: board(l, 0, 'side-l').id };
      l.f.run('cutout.add', { ...at, shape: 'circle', x: 300, y: 300, width: 60 });
      if (locked) l.f.run('cabinet.setBoard', { ...at, locked: true });
      const own = () => {
        const b = board(l, 0, 'side-l');
        return [cutOf(b), b.z + b.width, b.z + (b.cutouts?.find((c) => !c.joint)?.y ?? NaN)];
      };
      expect(own()).toEqual(['↑100', 820, 400]);
      l.f.run('cabinet.setCorpus', { cabinetId: l.ids[0], depth: 580 });
      expect(own()).toEqual(['↑100', 820, 400]);
      l.f.run('assembly.removeSharedPart', { ids: [l.plinth] });
      expect(own()).toEqual(['–', 820, 400]);
    }
  });

  it(`${P} / 4: ruční posun a vlastní obrys zkráceného boku platí tak, jak je uživatel zadal`, () => {
    const side = (z: number) => {
      const l = lineOf('recessed', THREE, { returns: 'both' });
      l.f.run('cabinet.setBoard', { cabinetId: l.ids[0], boardId: board(l, 0, 'side-l').id, z });
      const b = board(l, 0, 'side-l');
      return [cutOf(b), b.z, b.z + b.width];
    };
    expect(side(200)).toEqual(['–', 200, 920]);
    // Pod horní hranu soklu se bok zkrátí znovu, horní hrana zůstane zadaná.
    expect(side(50)).toEqual(['↑100', 100, 770]);
    const l = lineOf('recessed', THREE, { returns: 'both' });
    const b = board(l, 0, 'side-l');
    const points = [
      { x: 0, y: 0 },
      { x: b.length, y: 0 },
      { x: b.length, y: b.width },
      { x: 100, y: b.width },
    ];
    l.f.run('cabinet.setBoardOutline', { cabinetId: l.ids[0], boardId: b.id, contour: { points } });
    const shaped = board(l, 0, 'side-l');
    expect([cutOf(shaped), shaped.z, shaped.width]).toEqual(['–', 100, 720]);
    expect(shaped.outline).toBeDefined();
    expect(hits(l)).toEqual([]);
  });

  it(`${P} / 4: zásuvka na boku zůstane na místě, i když se bok zkrátí nad sokl a zase vrátí`, () => {
    const l = lineOf('recessed', THREE);
    const [template] = l.f.run('itemTemplate.create', { definition: SIDE_SOCKET });
    const side = () => board(l, 0, 'side-l');
    const [id] = l.f.run('item.place', {
      ...{ template, storeyId: l.f.storeyId, point: { x: 0, y: 0 } },
      mount: { kind: 'face', side: 'side', host: { board: [l.ids[0], side().id] }, u: 300, v: 400 },
    }) as string[];
    // Výška kusu, výška výřezu v boku a uložení na boku.
    const at = () => [
      l.f.model.items[id as string]?.elevation,
      side().z + (side().cutouts?.find((c) => c.source)?.y ?? NaN),
      l.f.model.items[id as string]?.mount?.kind,
    ];
    const start = at();
    expect(start.slice(1)).toEqual([400, 'face']);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, returns: 'both' });
    expect([cutOf(side()), at()]).toEqual(['↑100', start]);
    l.f.run('assembly.removeSharedPart', { ids: [l.plinth] });
    expect([cutOf(side()), at()]).toEqual(['–', start]);
  });

  it(`${P} / 4: rozpuštění vrátí boky i skříňkám, které vlastní sokl nemají`, () => {
    const l = lineOf('recessed', THREE);
    const plain = l.ids.map((id) => l.cab(id));
    expect(plain.every((c) => c.plinthShared)).toBe(true);
    l.f.run('assembly.dissolve', { assemblyId: l.aid });
    for (const id of l.ids) {
      const own = l.cab(id).boards.find((b) => b.role === 'plinth');
      if (own) l.f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [own.id] });
    }
    const [aid] = l.f.run('assembly.create', { memberIds: l.ids, name: 'Bez soklu' }) as string[];
    l.f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
    expect(cuts(l)).toEqual(Array(3).fill('0–16×100 0–16×100'));
    l.f.run('assembly.dissolve', { assemblyId: aid });
    expect(cuts(l)).toEqual(Array(3).fill('– –'));
  });

  it(`${P} / 5: výřez je v seznamu dílců a v tělese boku (řez, pohled, 3D)`, () => {
    const l = lineOf('recessed', THREE);
    const c = l.cab(l.ids[1] as string);
    const row = cabinetParts(l.f.model, c).find((r) => r.note.includes('sokl'));
    expect(row).toMatchObject({ count: 2, note: 'výřez pro sokl 16 × 100' });
    const low = cabinetSolids(l.f.model, c)
      .filter((s) => s.boardId === board(l, 1, 'side-l').id)
      .flatMap((s) => s.faces.flat())
      .filter((q) => q.z < 1);
    // U podlahy začíná bok až za lištou.
    expect(Math.min(...low.map((q) => q.y))).toBeCloseTo(board(l, 1, 'side-l').y + 16, 3);
  });

  it(`${P} / 6: boky na nožkách zůstávají, volba konců nic nemění; u zapuštěného soklu ano`, () => {
    const l = lineOf('legs', THREE);
    expect(cuts(l)).toEqual(Array(3).fill('– –'));
    expect(plinthEndsMatter(l.f.model, l.cab(l.plinth))).toBe(false);
    const r = lineOf('recessed', THREE);
    expect(plinthEndsMatter(r.f.model, r.cab(r.plinth))).toBe(true);
  });

  it(`${P} / 6 (N2-1): vratka předsazeného soklu na volném konci bok zkrátí nad sokl, stěna u konce ho vrátí`, () => {
    const l = lineOf('flush', STRAIGHT);
    expect(cuts(l)).toEqual(['↑100 –', '– ↑100']);
    expect(board(l, 0, 'side-l')).toMatchObject({ z: 100, width: 720 });
    room(l.f, -150, -3000, 4000, 720);
    expect(cuts(l)[0]).toBe('– –');
  });

  it(`${P} / 6: ve variantě mezi boky vratku nahradí krajní bok`, () => {
    const l = lineOf('flush', STRAIGHT, { ends: 'between' });
    expect(l.cab(l.plinth).boards.map((b) => b.gen)).toEqual(['shared:plinth']);
    expect(cuts(l)).toEqual(['– –', '– –']);
  });

  it(`${P} / 6: krajní skříňka na nožkách mezi boky lištu nezkrátí`, () => {
    const l = lineOf('recessed', THREE, { ends: 'between', returns: 'none' });
    l.f.run('cabinet.setCorpus', { cabinetId: l.ids[0], plinthStyle: 'legs' });
    expect(rail(l)).toMatchObject({ x0: 0, x1: 2682 });
    expect(hits(l)).toEqual([]);
  });

  it(`${P} / 7: lišta delší než deska zůstává jeden kus s upozorněním na spoj jako dosud`, () => {
    const l = lineOf('recessed', [...THREE, [2700, 0, 0, 900]]);
    expect(l.cab(l.plinth).boards).toHaveLength(1);
    expect(l.cab(l.plinth).boards[0]?.length).toBe(3600);
  });

  it(`${P} / 8: stejné skříňky mají přes celou délku jedno označení, mezi boky je krajní jiná než vnitřní`, () => {
    const l = lineOf('recessed', [...THREE, [2700, 0, 0, 900]]);
    const keys = () => l.ids.map((id) => cabinetTypeKeys(l.f.model).get(id));
    expect(new Set(keys()).size).toBe(1);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, ends: 'between' });
    const [a, b, c, d] = keys();
    expect(b).toBe(c);
    expect(new Set([a, b, d]).size).toBe(3);
  });

  it(`${P} / 8: výřezy ani stěna u konce nemění otisk sestavy z knihovny, změna varianty ano`, () => {
    const l = lineOf('flush', STRAIGHT);
    const hash = contentHash(l.f.model, l.aid);
    room(l.f, -150, -3000, 4000, 720);
    expect(cuts(l)[0]).toBe('– –');
    expect(contentHash(l.f.model, l.aid)).toBe(hash);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, ends: 'between' });
    expect(contentHash(l.f.model, l.aid)).not.toBe(hash);
  });

  it(`${P} / 3: bok s výřezem pod šikminou zůstane seříznutý`, () => {
    const l = lineOf('recessed', THREE);
    const id = l.ids[0] as string;
    l.f.run('cabinet.setSlope', { cabinetId: id, low: 'left', height: 500, angle: 45 });
    const top = (i: string) =>
      Math.max(
        ...cabinetSolids(l.f.model, l.cab(id))
          .filter((s) => s.boardId === i)
          .flatMap((s) => s.faces.flat().map((q) => q.z)),
      );
    expect(cutOf(board(l, 0, 'side-l'))).toBe('0–16×100');
    expect(top(board(l, 0, 'side-l').id)).toBeLessThan(560);
  });
});
