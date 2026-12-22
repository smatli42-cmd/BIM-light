// Pole soklu na nožkách (navrh-nozky 3.1): zapuštění lišty a počet nožek hned, ostatní pod „Upřesnit nožky“.
// Ve vlastnostech vybrané nožky jsou všechna otevřená. Vše příkazy cabinet.setCorpus › legs a cabinet.setPlinth.
import {
  autoLegCount,
  LEG_SERIES,
  legClear,
  legCount,
  legFrontOf,
  legsOf,
  type Cabinet,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Cap, Check, More, Num, Select, Step } from './fields.tsx';

type Set = (patch: Record<string, unknown>) => void;

const SIDES = [
  ['left', 'levého boku'],
  ['right', 'pravého boku'],
  ['rear', 'zad'],
] as const;

/** Kde nožky samy uhnuly liště, která jde kolem skříně (navrh-nozky S8, S12). */
function ClearNote({ s, c }: { s: Session; c: Cabinet }) {
  const clear = legClear(s.model, c);
  const at = SIDES.flatMap(([k, name]) => (clear[k] ? [`od ${name} ${Math.round(clear[k])}`] : []));
  return at.length ? <Cap>Kolem jde sokl, nožky jsou {at.join(', ')} mm.</Cap> : null;
}

function Insets({ c, set }: { c: Cabinet; set: Set }) {
  if (!c.corpus) return null;
  const l = legsOf(c.corpus);
  return (
    <div class="cp-row3">
      <Num label="Od čela" testid="cp-leg-front" value={legFrontOf(c)} on={(front) => set({ front })} />
      <Num label="Od zad" testid="cp-leg-rear" value={l.rear} on={(rear) => set({ rear })} />
      <Num label="Od boku" testid="cp-leg-side" value={l.side} on={(side) => set({ side })} />
    </div>
  );
}

function Detail({ s, c, set }: { s: Session; c: Cabinet; set: Set }) {
  const k = c.corpus;
  if (!k) return null;
  const l = legsOf(k);
  const rail = (patch: Record<string, unknown>) => s.run('cabinet.setPlinth', { cabinetId: c.id, ...patch });
  return (
    <>
      <Insets c={c} set={set} />
      <ClearNote s={s} c={c} />
      <Check label="Zadní nožky" testid="cp-leg-back" on={l.back} set={(back) => set({ back })} />
      <div class="cp-row2">
        <Select
          label="Řada nožek"
          testid="cp-leg-series"
          value={String(l.series ?? 'auto')}
          items={[
            ['auto', 'Podle výšky'],
            ...LEG_SERIES.map((x) => [String(x.nominal), `${x.nominal} (${x.min}–${x.max})`] as const),
          ]}
          on={(v) => set({ series: v === 'auto' ? 'auto' : Number(v) })}
        />
        <Num
          label="Průměr nožky"
          testid="cp-leg-diameter"
          value={l.diameter}
          on={(diameter) => set({ diameter })}
        />
      </div>
      {!c.plinthShared && (
        <Num
          label="Tloušťka lišty"
          testid="cp-rail-thickness"
          line
          value={l.thickness}
          on={(thickness) => rail({ thickness })}
        />
      )}
    </>
  );
}

export function LegFields({ s, c, open }: { s: Session; c: Cabinet; open?: boolean }) {
  const k = c.corpus;
  if (!k) return null;
  const l = legsOf(k);
  const set: Set = (legs) => s.run('cabinet.setCorpus', { cabinetId: c.id, legs });
  const detail = <Detail s={s} c={c} set={set} />;
  return (
    <>
      {c.plinthShared ? (
        <Cap>Lištu má společný sokl sestavy – zapuštění se mění u něj.</Cap>
      ) : (
        <Num
          label="Zapuštění lišty za čela"
          testid="cp-setback"
          line
          value={l.setback}
          on={(setback) => s.run('cabinet.setPlinth', { cabinetId: c.id, setback })}
        />
      )}
      <Step
        label="Počet nožek"
        testid="cp-leg-count"
        value={legCount(k)}
        min={2}
        max={12}
        on={(count) => set({ count })}
      />
      {l.count !== undefined && (
        <Check
          label={`Počet podle šířky (${l.back ? autoLegCount(k) : Math.ceil(autoLegCount(k) / 2)})`}
          testid="cp-leg-count-auto"
          on={false}
          set={() => set({ count: 'auto' })}
        />
      )}
      {open ? (
        detail
      ) : (
        <More label="Upřesnit nožky" testid="cp-leg-more">
          {detail}
        </More>
      )}
    </>
  );
}
