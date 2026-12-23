// Dráha ohýbané desky a lamel (atyp A3d, navrh-atyp-a3d kap. 2, 4, Rozhodl Code 7): body s oblouky v půdorysu,
// kresba bloku z Editoru 2D, nebo podle obrysu vodorovného dílce (follow – dráha sleduje obrys živě; zadání
// bodů nebo kresby vazbu zruší).
import type { PartPathData } from '../../cabinet/part-path.ts';
import { pathFromDrafts } from '../../cabinet/part-path-block.ts';
import { followPath, type PartPathFollow } from '../../cabinet/path-follow.ts';
import { storedOf, type StoredPath } from '../../cabinet/stored-path.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec3 } from '../../covering/frame.ts';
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

/** Dosavadní dráha upravovaného prvku. */
type OldPath = PartPathData & { readonly follow?: PartPathFollow };

/** Jen oblouky nebo uzavření bez dráhy: platí pro dosavadní body (dráha podle obrysu je má z obrysu). */
function withOldPath(p: BentPathIn, old?: OldPath): BentPathIn {
  if (!old || p.path || p.blockId || p.follow || (!p.arcs && p.closed === undefined)) return p;
  if (old.follow) fail('invalid', 'Dráha jde podle obrysu dílce – oblouky zadej i s body dráhy (path)');
  const closed = p.closed ?? old.closed;
  const arcs = p.arcs ?? old.arcs;
  return { path: [...old.path], ...(arcs && { arcs: [...arcs] }), ...(closed && { closed }) };
}

/** Dráha z parametrů (`old` = dosavadní při úpravě); undefined = nic nezadáno. */
export function bentPathOf(m: Model, c: Cabinet, p0: BentPathIn, old?: OldPath): StoredPath | undefined {
  const p = withOldPath(p0, old);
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
