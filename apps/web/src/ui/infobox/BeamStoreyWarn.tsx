// Upozornění „trám leží daleko mimo své podlaží“ (požadavek uživatele 2026-11-28): podlaží Krov založené
// ve výšce 0 a krov o 6 m výš. Nabídne nastavit výšku podlaží na horní líc stropu pod ním (storey.update
// s keepElements) – trámy zůstanou na místě, jejich výšky nad podlažím se zmenší.
import { beamOffStorey, storeyElevationFromSlabBelow, type Beam } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function BeamStoreyWarn({ s, beams }: { s: Session; beams: readonly Beam[] }) {
  const b = beams.find((x) => beamOffStorey(s.model, x));
  if (!b) return null;
  const st = s.model.storeys[b.storeyId];
  const z = storeyElevationFromSlabBelow(s.model, b);
  return (
    <section class="ib-warn" data-testid="beam-storey-warn">
      <p>
        Trám leží {(Math.min(b.start.z, b.end.z) / 1000).toFixed(2).replace('.', ',')} m nad podlažím{' '}
        {st?.name}. Krov patří do podlaží podkroví, které začíná na stropě pod ním.
      </p>
      {z !== null && (
        <button
          data-testid="beam-storey-fix"
          onClick={() => s.run('storey.update', { storeyId: b.storeyId, elevation: z, keepElements: true })}
        >
          Nastavit výšku podlaží {st?.name} na {(z / 1000).toFixed(3).replace('.', ',')} (strop pod ním)
        </button>
      )}
    </section>
  );
}
