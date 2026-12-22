// Pomůcky domu s podkrovím: kusy se zadávají obdélníkem v půdorysu a stranou, kam míří čelo. Skříň i předmět
// tak mají stejný zápis a rozvrh jde číst jako tabulka.
import type { Id } from '../ids/index.ts';
import { at, wallAt } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

/** Kam míří čelo: S = k jihu (−y), N = k severu, E = k východu, W = k západu. */
export type Face = 'S' | 'N' | 'E' | 'W';
/** Obdélník v půdorysu [x0, y0, x1, y1] v mm. */
export type Rect = readonly [number, number, number, number];

const TURN: Record<Face, number> = { S: 0, E: 90, N: 180, W: -90 };

/** Střed zadní hrany obdélníku. */
function back([x0, y0, x1, y1]: Rect, face: Face) {
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return { S: at(cx, y1), N: at(cx, y0), E: at(x0, cy), W: at(x1, cy) }[face];
}

const size = ([x0, y0, x1, y1]: Rect, face: Face) =>
  face === 'S' || face === 'N' ? { width: x1 - x0, depth: y1 - y0 } : { width: y1 - y0, depth: x1 - x0 };

export interface CabinetSpec {
  readonly storeyId: Id;
  readonly box: Rect;
  readonly face: Face;
  readonly height: number;
  readonly name: string;
  readonly mark?: string;
  readonly plinth?: number;
  readonly elevation?: number;
  /** Šablona přihrádek; rozměry z ní přepíše `box` a `height`. */
  readonly template?: string;
  readonly doors?: 0 | 1 | 2;
  readonly shelves?: number;
  readonly hinge?: 'left' | 'right';
  /** Nahoře strop, nebo nosné lišty (pod varnou desku). */
  readonly top?: 'board' | 'rails';
}

/** Skříň zády ke stěně za obdélníkem (jde pak se stěnou). */
export function cabinet(c: SampleContext, s: CabinetSpec): Id {
  const { storeyId, box, face, template, mark, ...rest } = s;
  const dims = { ...size(box, face), height: s.height, plinth: s.plinth ?? 0 };
  const p = back(box, face);
  // Bod musí ležet na straně místnosti: o kousek před lícem stěny.
  const inside = { S: at(p.x, p.y - 5), N: at(p.x, p.y + 5), E: at(p.x + 5, p.y), W: at(p.x - 5, p.y) }[face];
  const [cabinetId = ''] = c.run('cabinet.create', {
    ...rest,
    ...dims,
    ...{ wallId: wallAt(c, storeyId, p), point: inside },
  });
  if (template) {
    c.run('cabinet.fromTemplate', { cabinetId, template });
    c.run('cabinet.setCorpus', { cabinetId, ...dims });
  }
  if (mark) c.run('furniture.setMark', { elementId: cabinetId, mark });
  return cabinetId;
}

/** Předmět do obdélníku: šířku a hloubku dostane jako míry, `params` je doplní nebo přepíšou. */
export function item(
  c: SampleContext,
  storeyId: Id,
  template: string,
  box: Rect,
  face: Face,
  params: Record<string, unknown> = {},
  extra: Record<string, unknown> = {},
): Id {
  const own = template === 'bed' ? {} : size(box, face);
  return (
    c.run('item.place', {
      ...{ storeyId, template, point: back(box, face), rotation: TURN[face] },
      ...{ params: { ...own, ...params }, ...extra },
    })[0] ?? ''
  );
}
