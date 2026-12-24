// Švy a šňůry lemu podle podrobnosti (STAV-tvary-3d L): v hrubé nic, ve střední jedna čára po povrchu, v jemné obrys
// šňůry. Šev je čára v každé podrobnosti kromě hrubé.
import type { Vec3 } from '../covering/frame.ts';
import type { TriMesh } from './types.ts';

/** Šňůra lemu: osa na povrchu a síť dílu, po kterém vede. */
export interface Cord {
  readonly line: readonly Vec3[];
  readonly on: TriMesh;
}

const PLAIN = new WeakMap<TriMesh, TriMesh>();

/** Síť s dalšími švy. */
export const withSeams = (m: TriMesh, lines: readonly (readonly Vec3[])[]): TriMesh =>
  lines.length ? { ...m, seams: [...(m.seams ?? []), ...lines] } : m;

/** Síť bez švů (stejný vstup = stejný objekt, řez si ho pamatuje). */
export function withoutSeams(m: TriMesh): TriMesh {
  if (!m.seams) return m;
  const { seams: _, ...rest } = m;
  const out = PLAIN.get(m) ?? rest;
  PLAIN.set(m, out);
  return out;
}

const LACED = new WeakMap<TriMesh, { cords: readonly Cord[]; out: TriMesh }>();

function laced(m: TriMesh, cords: readonly Cord[]): TriMesh {
  const old = LACED.get(m);
  if (old && old.cords.length === cords.length && old.cords.every((c, i) => c === cords[i])) return old.out;
  const out = withSeams(
    m,
    cords.map((c) => c.line),
  );
  LACED.set(m, { cords, out });
  return out;
}

export type TrimDetail = 'coarse' | 'medium' | 'fine';

/** Tělesa pro danou podrobnost; `mesh` čte a `put` vrací síť tělesa. */
export function trimDetail<T extends { readonly cord?: Cord }>(
  solids: readonly T[],
  detail: TrimDetail,
  mesh: (s: T) => TriMesh | undefined,
  put: (s: T, m: TriMesh) => T,
): readonly T[] {
  if (detail === 'fine' || !solids.some((s) => s.cord || mesh(s)?.seams)) return solids;
  const cords = solids.flatMap((s) => s.cord ?? []);
  const done = new Set<TriMesh>();
  const out = solids.flatMap((s) => {
    if (s.cord) return [];
    const own = mesh(s);
    if (!own) return [s];
    if (detail === 'coarse') return own.seams ? [put(s, withoutSeams(own))] : [s];
    const mine = cords.filter((c) => c.on === own);
    done.add(own);
    return mine.length ? [put(s, laced(own, mine))] : [s];
  });
  // Šňůra, jejíž díl mezi tělesy není, zůstane nakreslená celá.
  return detail === 'coarse' ? out : [...out, ...solids.filter((s) => s.cord && !done.has(s.cord.on))];
}
