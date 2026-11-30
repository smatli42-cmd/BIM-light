// Pásky v plných vazbách generátoru krovu (pokyn uživatele 2026-11-30: pásek se zadává výškou spodní hrany
// na líci sloupku od podlahy a úhlem): u každého sloupku dva pásky ve svislé rovině vaznice (na obě strany),
// spočítané stejnou funkcí jako ruční pásek (beam/brace.ts). Pásek, který by vaznici nezasáhl (výška, úhel,
// konec vaznice), se vynechá. Spoje „k prvku“: začátek ke sloupku, konec k vaznici.
import { DEFAULT_BEAM_TYPE } from '../beam/library.ts';
import { braceGeometry } from '../beam/brace.ts';
import type { Vec2 } from '../geometry/index.ts';
import { section, type FrameCtx, type MemberSpec } from './spec.ts';
import { trussSettings } from './truss-settings.ts';

/**
 * Pásky ke sloupku `post` (osa svislá, vršek na spodním líci vaznice `purlinKey`), d = směr vaznice,
 * room = kolik vaznice zbývá od sloupku proti směru d a ve směru d (mm).
 */
export function trussBraces(
  ctx: FrameCtx,
  post: MemberSpec,
  d: Vec2,
  room: readonly [number, number],
  purlinKey: string,
): MemberSpec[] {
  const t = trussSettings(ctx.s);
  if (!t.braces) return [];
  const floorZ = ctx.model.storeys[ctx.roof.storeyId]?.elevation ?? 0;
  const half = section(ctx, t.postTypeId).width / 2;
  const braceHeight = section(ctx, DEFAULT_BEAM_TYPE.brace).height;
  return ([1, -1] as const).flatMap((k): MemberSpec[] => {
    const g = braceGeometry({
      origin: post.start,
      dir: { x: d.x * k, y: d.y * k },
      half,
      floorZ,
      postBottomZ: post.start.z,
      purlinBottomZ: post.end.z,
      braceHeight,
      angle: t.braceAngle,
      footHeight: t.braceHeight,
      reach: k > 0 ? [-room[0], room[1]] : [-room[1], room[0]],
    });
    if (typeof g === 'string') return [];
    return [
      {
        key: `${post.key}p${k > 0 ? 'R' : 'L'}`,
        role: 'brace',
        typeId: DEFAULT_BEAM_TYPE.brace,
        start: g.start,
        end: g.end,
        vAlign: 'center',
        hAlign: 'center',
        startCut: { kind: 'to', key: post.key },
        endCut: { kind: 'to', key: purlinKey },
      },
    ];
  });
}
