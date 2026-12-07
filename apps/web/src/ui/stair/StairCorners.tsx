// Zalomení na každém lomu zvlášť (katalog-schodiste 9a „navrhuji lépe“ 3, S4a): u schodiště s více lomy
// jde v každém lomu zvolit podestu, nebo zabíhavé stupně (stair.update › corners; stopa po zónách
// stair.setFootprint › turn).
import { stairTurns, type Stair } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Pick } from './StairFields.tsx';

const ITEMS = [
  ['landing', 'Podesta'],
  ['winders', 'Zabíhavé stupně'],
] as const;

export function StairCorners({ s, st }: { s: Session; st: Stair }) {
  const set = (i: number, v: string) =>
    s.run('stair.update', { stairId: st.id, corners: st.corners.map((c, j) => (j === i ? v : c)) });
  return (
    <div data-testid="stair-corners">
      {st.corners.map((c, i) => (
        <Pick
          key={i}
          label={`Lom ${i + 1}`}
          testid={`stair-corner-${i + 1}`}
          value={c}
          items={ITEMS}
          on={(v) => set(i, v)}
        />
      ))}
    </div>
  );
}

/** Lomy schodiště se stopou po zónách (K1c): podesta / zabíhavé stupně přes stair.setFootprint {turn, as};
 * rovná mezipodesta volbu nemá. */
export function StairTurns({ s, st }: { s: Session; st: Stair }) {
  const turns = stairTurns(st.footprint).filter((t) => !t.straight);
  if (!turns.length) return null;
  return (
    <div data-testid="stair-turns">
      {turns.map((t) => (
        <Pick
          key={t.turn}
          label={`Lom ${t.turn}`}
          testid={`stair-turn-${t.turn}`}
          value={t.kind}
          items={ITEMS}
          on={(v) => s.run('stair.setFootprint', { stairId: st.id, turn: t.turn, as: v })}
        />
      ))}
    </div>
  );
}
