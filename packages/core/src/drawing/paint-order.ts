// Pořadí kreslení primitiv, stejné pro obrazovku, SVG i PDF: výplně, pak šrafy, pak čáry a texty (čára nikdy pod
// výplní). Navazující čáry 2D kresby jsou jedna lomená čára (pokyn uživatele 2026-12-15, standard 2.17).
import { SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { joinLinePrimitives } from './join-lines.ts';
import { COVER_ROLE, type Primitive } from './primitives.ts';

const isMask = (p: Primitive) =>
  p.kind === 'image' ||
  (p.kind === 'fill' && (p.source.role === SYMBOL_MASK_ROLE || p.source.role === COVER_ROLE));

/** Úseky kresby; každý další začíná maskou nebo obrázkem. */
function maskRuns(prims: readonly Primitive[]): Primitive[][] {
  let run: Primitive[] = [];
  const runs = [run];
  for (const p of prims) {
    if (isMask(p)) runs.push((run = []));
    run.push(p);
  }
  return runs;
}

/**
 * Primitiva v pořadí kreslení. Maska (značka 2D, kolečko popisky nábytku) a obrázek zakryjí vše před sebou i s čarami,
 * proto se kreslí po úsecích mezi nimi.
 */
export function paintOrder(prims: readonly Primitive[]): Primitive[] {
  return maskRuns(joinLinePrimitives(prims)).flatMap((run) => [
    ...run.filter((p) => p.kind === 'image'),
    ...run.filter((p) => p.kind === 'fill'),
    ...run.filter((p) => p.kind === 'hatch'),
    ...run.filter((p) => p.kind === 'line' || p.kind === 'text'),
  ]);
}
