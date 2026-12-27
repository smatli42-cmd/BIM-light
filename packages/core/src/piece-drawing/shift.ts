// Anotace pohledu kusu drží u kusu: když se počátek výkresu proti kusu posune (kus změnil výšku, sestava se
// prodloužila doleva), posunou se o stejný vektor volné anotace, kresby na listech i ořez. Kóty vázané na hrany
// se přepočítají samy.
import { translateShape } from '../drafting/transform.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LevelDimension } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { SheetDrawing } from '../sheet/types.ts';

const each = <T>(rec: Readonly<Record<Id, T>>, own: (x: T) => boolean, next: (x: T) => T) =>
  Object.values(rec).some(own)
    ? Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, own(x) ? next(x) : x]))
    : rec;

/** Praporek výškové kóty má `at` po výkrese; u otvoru a kóty terénu je to posun od prvku. */
const alongSheet = (d: LevelDimension) => d.ref.kind !== 'opening' && d.ref.kind !== 'terrainMark';

export function shiftAnnotations(m: Model, sectionId: Id, v: Vec2): Model {
  const add = (p: Vec2): Vec2 => ({ x: p.x + v.x, y: p.y + v.y });
  const placed = (d: SheetDrawing) => d.source.kind === 'section' && d.source.id === sectionId;
  return {
    ...m,
    drafts: each(
      m.drafts,
      (d) => d.owner.kind === 'section' && d.owner.sectionId === sectionId,
      (d) => ({ ...d, shape: translateShape(d.shape, v) }),
    ),
    symbols: each(
      m.symbols,
      (s) => s.owner.kind === 'section' && s.owner.sectionId === sectionId,
      (s) => ({ ...s, at: add(s.at) }),
    ),
    sectionDims: each(
      m.sectionDims,
      (d) => d.sectionId === sectionId,
      (d) => ({ ...d, offset: d.offset + (d.orientation === 'vertical' ? v.x : v.y) }),
    ),
    levelDims: each(
      m.levelDims,
      (d) => d.sectionId === sectionId && alongSheet(d),
      (d) => ({ ...d, at: d.at + v.x }),
    ),
    sheets: each(
      m.sheets,
      (s) => s.drawings.some(placed),
      (s) => ({
        ...s,
        drawings: s.drawings.map((d) =>
          placed(d)
            ? {
                ...d,
                anchor: add(d.anchor),
                ...(d.crop && { crop: { min: add(d.crop.min), max: add(d.crop.max) } }),
              }
            : d,
        ),
      }),
    ),
  };
}
