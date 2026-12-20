// Dráha ohýbané desky a lamel (atyp A3d, navrh-atyp-a3d kap. 2, 4, Rozhodl Code 7): body s oblouky v půdorysu,
// kresba bloku z Editoru 2D, nebo podle obrysu vodorovného dílce (follow – dráha sleduje obrys živě; zadání
// bodů nebo kresby vazbu zruší).
import { pathFromDrafts } from '../../cabinet/part-path-block.ts';
import { followPath, type PartPathFollow } from '../../cabinet/path-follow.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec3 } from '../../covering/frame.ts';
import type { BulgePath } from '../../geometry/bulge-path.ts';
import type { Model } from '../../model/types.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { blockOf2D } from '../block/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { PATH_FIELDS } from './profile-path.ts';

export const FOLLOW_FIELD: JsonSchema = S.object(
  {
    boardId: { type: 'string', description: 'vodorovný dílec skříně (např. pracovní deska z obrysu A3b)' },
    from: S.number('první hrana úseku obrysu (index z cabinet.boardEdges)'),
    to: S.number('poslední hrana úseku (včetně; menší než from = přes začátek obrysu)'),
    offset: S.number('odsazení dovnitř dílce (mm), např. 25 = čelo za hranou desky'),
    fromAt: S.number('začátek uvnitř hrany from: poměr její délky 0–1 (výchozí 0)', {
      minimum: 0,
      maximum: 1,
    }),
    toAt: S.number('konec uvnitř hrany to: poměr její délky 0–1 (výchozí 1 = celá hrana)', {
      minimum: 0,
      maximum: 1,
    }),
    fromLength: S.number('začátek uvnitř hrany from v mm od jejího začátku (přednost před fromAt)', {
      minimum: 0,
    }),
    toLength: S.number('konec uvnitř hrany to v mm od jejího začátku (přednost před toAt)', { minimum: 0 }),
  },
  ['boardId', 'from', 'to', 'offset'],
);

export const BENT_PATH_FIELDS: Record<string, JsonSchema> = {
  path: {
    ...(PATH_FIELDS['path'] as JsonSchema),
    description:
      'dráha v půdorysu, lokální soustava skříně (x po čele, y dozadu; z se nepoužije); deska / ' +
      'obklad ven = vpravo od směru dráhy',
  },
  arcs: PATH_FIELDS['arcs'] as JsonSchema,
  closed: PATH_FIELDS['closed'] as JsonSchema,
  blockId: { ...S.id, description: 'místo path: dráha z kresby bloku 2D (jeden tah čar, oblouků, křivek)' },
  follow: { ...FOLLOW_FIELD, description: 'místo path: podle obrysu vodorovného dílce (sleduje jeho změny)' },
};

export interface BentPathIn {
  path?: Vec3[];
  arcs?: (number | null)[];
  closed?: boolean;
  blockId?: string;
  follow?: PartPathFollow;
}

export interface StoredPath {
  readonly path: Vec3[];
  readonly arcs?: (number | null)[];
  readonly closed?: boolean;
  readonly follow?: PartPathFollow;
}

/** Uložená dráha z rovinné dráhy (z = 0). */
export function storedOf(p: BulgePath, follow?: PartPathFollow): StoredPath {
  const segs = p.closed ? p.points.length : p.points.length - 1;
  const arcs = p.bulges.slice(0, segs).map((k) => (Math.abs(k) > 1e-9 ? k : null));
  return {
    path: p.points.map((q) => ({ x: q.x, y: q.y, z: 0 })),
    ...(arcs.some((k) => k !== null) && { arcs }),
    ...(p.closed && { closed: true }),
    ...(follow && { follow }),
  };
}

/** Dráha z parametrů; undefined = nic nezadáno. */
export function bentPathOf(m: Model, c: Cabinet, p: BentPathIn): StoredPath | undefined {
  if (p.follow) {
    const f = followPath(c, p.follow);
    if (!f)
      fail(
        'invalid',
        `Dílec ${p.follow.boardId} není vodorovný dílec skříně, nebo hrany ${p.follow.from}–${p.follow.to} nemá, nebo začátek (fromAt / fromLength) není před koncem`,
      );
    return storedOf(f, p.follow);
  }
  if (p.path)
    return {
      path: p.path.map((q) => ({ x: q.x, y: q.y, z: 0 })),
      ...(p.arcs?.some((k) => k) && { arcs: p.arcs }),
      ...(p.closed && { closed: true }),
    };
  if (p.blockId) {
    blockOf2D(m, p.blockId);
    const r = pathFromDrafts(paperDrafts(m, 'block', p.blockId));
    if (!r.ok) fail('invalid', r.issues.map((i) => i.message).join('; '));
    return storedOf(r.path);
  }
  return undefined;
}

/** Prvek s novou dráhou: pole dráhy nahrazená, vazba follow jen z nové dráhy. */
export function withStored<T extends { path: readonly Vec3[] }>(x: T, d: StoredPath): T {
  const { arcs: _a, closed: _c, follow: _f, ...rest } = x as T & StoredPath;
  return { ...rest, ...d } as T;
}
