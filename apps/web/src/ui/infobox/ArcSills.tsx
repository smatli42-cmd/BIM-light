// Tvar parapetů okna v obloukové stěně (připomínka uživatele 2026-11-30): vnitřní a vnější zvlášť, rovný
// nebo podle stěny (příkaz opening.setSillShape). Jen u okna s parapetem v obloukové stěně.
import { sillShapeOf, type Opening, type SillSide } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { common, MIXED, MixedOption } from '../kit/mixed.tsx';

const LABEL: Record<SillSide, string> = { inner: 'Vnitřní parapet', outer: 'Vnější parapet' };

export function ArcSills({ s, ops }: { s: Session; ops: readonly Opening[] }) {
  const first = ops[0];
  const host = first && s.model.elements[first.hostId];
  if (!first?.fill || host?.category !== 'wall' || !('path' in host) || host.path.kind !== 'arc') return null;
  const t = s.model.windowTypes[first.fill.typeId];
  if (!t || t.kind !== 'window' || first.sill <= 0 || ops.some((o) => !o.fill)) return null;
  const shape = (side: SillSide) => common(ops, (o) => o.fill && sillShapeOf(o.fill, side));
  const sides = (['inner', 'outer'] as const).filter((side) => t.sills[side].on);
  return (
    <>
      {sides.map((side) => (
        <label key={side}>
          {LABEL[side]}
          <select
            data-testid={`sill-shape-${side}`}
            value={shape(side) ?? MIXED}
            onChange={(e) =>
              s.run('opening.setSillShape', {
                openingIds: ops.map((o) => o.id),
                [side]: e.currentTarget.value,
              })
            }
          >
            <MixedOption on={shape(side) === undefined} />
            <option value="wall">podle stěny (oblouk)</option>
            <option value="straight">rovný</option>
          </select>
        </label>
      ))}
    </>
  );
}
