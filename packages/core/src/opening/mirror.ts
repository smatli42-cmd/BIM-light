// Strana otevírání nebo niky a ruka okna / dveří po zrcadlení jen otvoru: levé → pravé, stejně jako když se
// zrcadlí celá stěna. Směr otevírání se zrcadlí v půdorysu a najde se k němu líc cílové stěny.
import { dot, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { OpeningFill } from '../window/types.ts';
import { stationAt } from './along.ts';
import type { Opening, OpeningSide } from './types.ts';

/**
 * Výplň otvoru, jehož stěna se zrcadlila celá (RD-111). Levé a pravé se počítá při pohledu ze strany otevírání:
 * ta zůstane týmž lícem, proto se musí přehodit ruka – jinak by závěsy přešly na druhé ostění.
 */
export const withMirroredFill = <T extends { readonly fill?: OpeningFill | undefined }>(o: T): T =>
  o.fill ? { ...o, fill: { ...o.fill, mirror: !o.fill.mirror } } : o;

/** Směr ven z referenčního líce stěny v místě `s`. */
function refOut(model: Model, w: Wall, s: number): Vec2 {
  const { ref, opp } = wallSection(model, w).faces;
  return mul(stationAt(w.path, s).normal, Math.sign(ref - opp) || 1);
}

/** Otvor `o` ze stěny `from` po zrcadlení (`image` = obraz směru) do stěny `to` se středem v `s`. */
export function mirroredSides(
  model: Model,
  o: Opening,
  from: Wall,
  image: (v: Vec2) => Vec2,
  to: Wall,
  s: number,
): Opening {
  const v = image(refOut(model, from, o.offset + o.width / 2));
  const flip = dot(v, refOut(model, to, s)) < 0;
  const turn = (x: OpeningSide): OpeningSide => (flip ? (x === 'ref' ? 'opp' : 'ref') : x);
  if (o.kind === 'niche') return { ...o, side: turn(o.side) };
  if (!o.fill) return o;
  return { ...o, fill: { ...o.fill, mirror: !o.fill.mirror, openSide: turn(o.fill.openSide) } };
}
