// Zkušební linky pro testy řad sestavy (navrh-nozky, etapa 2): skříně 560 hluboké, čelo na dané straně.
import type { Board, Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

export type PlinthKind = 'recessed' | 'flush' | 'legs';

/** Skříň s čelem na úsečce od bodu (x, y) ve směru natočení. */
export type Place = readonly [x: number, y: number, angle: number, width: number];

/** Rovná řada 0–1800 s čelem dolů (y = 0). */
export const STRAIGHT: readonly Place[] = [
  [0, 0, 0, 900],
  [900, 0, 0, 900],
];
/** Pravé rameno: od rohu dolů, čelo doleva (x = 1240), záda x = 1800. */
export const RIGHT: Place = [1240, 0, 270, 900];
/** Levé rameno: čelo doprava (x = 560), záda x = 0. */
export const LEFT: Place = [560, -900, 90, 900];
/** Řada zády k rovné řadě (čelo nahoru, y = 1120). */
export const BACK: readonly Place[] = [
  [1800, 1120, 180, 900],
  [900, 1120, 180, 900],
];

export interface Line {
  readonly f: Fixture;
  readonly ids: readonly string[];
  readonly aid: string;
  readonly plinth: string;
  readonly cab: (id: string) => Cabinet;
}

export function lineOf(style: PlinthKind, places: readonly Place[], extra: object = {}, f = fixture()): Line {
  const ids = places.map(
    ([x, y, angle, width]) =>
      f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: vec(x, y), angle, width, height: 820, depth: 560 },
        ...{ plinth: 100, doors: 1, plinthStyle: style },
      })[0] as string,
  );
  const [aid] = f.run('assembly.create', { memberIds: ids }) as [string];
  const [plinth] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth', ...extra }) as [string];
  return { f, ids, aid, plinth, cab: (id) => f.model.cabinets[id] as Cabinet };
}

/** Místnost ze stěn kolem obdélníku. */
export function room(f: Fixture, x0: number, y0: number, x1: number, y1: number): void {
  f.line(vec(x0, y0), vec(x1, y0));
  f.line(vec(x1, y0), vec(x1, y1));
  f.line(vec(x1, y1), vec(x0, y1));
  f.line(vec(x0, y1), vec(x0, y0));
}

/** Dílce: klíč, délka a pokosy („oi“ = začátek vnější, konec vnitřní, „-“ kolmo). */
export const short = (c: Cabinet): string[] =>
  c.boards.map((b: Board) => {
    const k = (v?: string) => (v ? v[0] : '-');
    return `${(b.gen ?? '').replace('shared:', '')} ${Math.round(b.length)} ${k(b.miter?.start)}${k(b.miter?.end)}`;
  });
