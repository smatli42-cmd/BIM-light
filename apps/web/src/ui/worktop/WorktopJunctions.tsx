// Spoje pracovní desky v rohu a v T (E4f / 2): u každého konce řady, který naráží na jinou řadu, volba
// bez spoje / pokos / na tupo. Každá volba = jeden příkaz worktop.setJunction (jeden krok Zpět).
import { worktopJunctionEnds, type JunctionEnd, type Worktop } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

const KINDS = [
  ['none', 'bez spoje (jeden kus)'],
  ['miter', 'pokos'],
  ['butt', 'na tupo (tato řada končí)'],
  ['through', 'na tupo (druhá řada končí)'],
] as const;

/** Volby konce: pokos jen v rohu do L; „druhá řada končí“ jen jako stav (mění se na druhém konci). */
const shown = (e: JunctionEnd, k: string) =>
  (k !== 'miter' || e.shape === 'L') && (k !== 'through' || e.kind === 'through');

const endLabel = (s: Session, e: JunctionEnd) => {
  const c = s.model.cabinets[e.cabinetId];
  const side = e.end === 'start' ? 'levý' : 'pravý';
  return `${e.shape === 'T' ? 'T' : 'Roh'} – ${side} konec řady u ${c?.mark || e.cabinetId}`;
};

export function WorktopJunctions({ s, w }: { s: Session; w: Worktop }) {
  const ends = worktopJunctionEnds(s.model, w);
  if (!ends.length) return null;
  return (
    <>
      {ends.map((e) => (
        <label key={`${e.cabinetId}-${e.end}`}>
          {endLabel(s, e)}
          <select
            value={e.kind}
            data-testid={`worktop-junction-${e.cabinetId}-${e.end}`}
            onChange={(ev) =>
              s.run('worktop.setJunction', {
                worktopId: w.id,
                cabinetId: e.cabinetId,
                end: e.end,
                kind: (ev.target as HTMLSelectElement).value,
              })
            }
          >
            {KINDS.filter(([k]) => shown(e, k)).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
    </>
  );
}
