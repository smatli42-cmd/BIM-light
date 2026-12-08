// Panel výběru › Dělicí čára (návrh ovládání výkresu obkladu VO1): směr, poloha číslem od vazby (začátek /
// konec líce, podlaha / strop), změna vazby a smazání. Příkazy covering.moveDivider / removeDivider.
import { divisionFor, faceKey, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { removeSelectedDivider } from './part-actions.ts';

const FROM = {
  v: [
    ['start', 'od začátku líce'],
    ['end', 'od konce líce'],
  ],
  h: [
    ['floor', 'od podlahy'],
    ['ceiling', 'od stropu'],
  ],
} as const;

export function DividerProps({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  const d = f?.divider
    ? divisionFor(r, f.wallId, f.side).dividers.find((x) => x.id === f.divider)
    : undefined;
  if (!f || !d) return null;
  const base = { roomId: r.id, surface: faceKey(f.wallId, f.side), dividerId: d.id };
  const move = (patch: { d?: number; from?: string }) => s.run('covering.moveDivider', { ...base, ...patch });
  return (
    <div class="ib-face" data-testid="elevation-divider-props">
      <div class="ib-row">
        <strong>Dělicí čára {d.id}</strong>
        <span class="muted">{d.dir === 'v' ? 'svislá' : 'vodorovná'}</span>
      </div>
      <div class="ib-zone" title="Poloha čáry v mm od vazby; čára drží vzdálenost i po změně stěny">
        <NumberInput testid="elevation-divider-d" value={Math.round(d.at.d)} onSet={(v) => move({ d: v })} />
        <span>mm</span>
        <select
          data-testid="elevation-divider-from"
          value={d.at.from}
          onChange={(e) => move({ from: e.currentTarget.value })}
          title="Vazba: odkud se poloha měří; změna vazby nechá čáru na místě"
        >
          {FROM[d.dir].map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div class="ib-row">
        <button
          data-testid="elevation-divider-delete"
          title="Smaže čáru (Delete); sousední díly se sloučí, větší vyhraje"
          onClick={() => removeSelectedDivider(s)}
        >
          Smazat čáru
        </button>
      </div>
    </div>
  );
}
