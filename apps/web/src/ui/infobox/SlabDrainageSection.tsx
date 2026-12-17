// Info box desky ploché střechy – sekce Spád (plocha-strecha P1, návrh 7 P1): druh spádu, spád v %, nejmenší
// tloušťka spádové vrstvy, u roviny směr; vpusti (DN, smazat, nástroj Vpusť) a souhrn – nejvyšší a nejnižší
// bod horního líce, tloušťky a objem klínů; P3 typy vpustí, čáry, přepady a kontrola.
// Model mění jen příkazy slab.setDrainage a drain.* (jako AI).
import { DEFAULT_DRAINAGE_SLOPE, drainageReport, type DrainageMode, type Slab } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';
import { flag } from '../../flags.ts';
import { SlabRoofP4 } from './SlabRoofP4.tsx';
import { DrainTypeSelect, SlabDrainageChecks } from './SlabDrainageChecks.tsx';

const INFO =
  'Spád dělá vrstva skladby označená „Spádová vrstva“ (Editor typů): spodek desky zůstává rovný, vrstvy nad ' +
  'ní jdou se sklonem. K vpustem = kolem každé vpusti obrácený jehlan, mezi vpustmi hřbety; rovina = ' +
  'pultový spád. Horní líc desky (odsazení) platí v nejnižším místě.';

const MODES: { value: DrainageMode; label: string }[] = [
  { value: 'drains', label: 'k vpustem' },
  { value: 'plane', label: 'rovina (pultový)' },
  { value: 'none', label: 'bez spádu' },
];

const level = (mm: number) => `${mm >= 0 ? '+' : '−'}${(Math.abs(mm) / 1000).toFixed(3).replace('.', ',')}`;
const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

function Drains({ s, slab }: { s: Session; slab: Slab }) {
  const r = drainageReport(s.model, slab);
  return (
    <>
      <div class="ib-row">
        <span class="muted">Vpusti</span>
        <strong data-testid="drain-count">{r.drains.length}</strong>
      </div>
      <ul class="ib-list" data-testid="drain-list">
        {r.drains.map((d, i) => (
          <li key={d.id} class="ib-row">
            <span>
              {d.label} DN {d.diameter}
            </span>
            <DrainTypeSelect s={s} drainId={d.id} typeId={d.typeId} />
            <button
              data-testid={`drain-delete-${i}`}
              title="Smazat vpusť"
              onClick={() => s.run('drain.delete', { drainIds: [d.id] })}
            >
              Smazat
            </button>
          </li>
        ))}
      </ul>
      <button data-testid="drain-tool" onClick={() => s.setTool('drain')}>
        Osadit vpusť…
      </button>
    </>
  );
}

function Summary({ s, slab }: { s: Session; slab: Slab }) {
  const r = drainageReport(s.model, slab);
  if (r.problem)
    return (
      <p class="muted" data-testid="drainage-problem">
        Spád se nepočítá: {r.problem}.
      </p>
    );
  return (
    <>
      <div class="ib-row">
        <span class="muted">Horní líc</span>
        <strong data-testid="drainage-levels">
          {level(r.lowest)} až {level(r.highest)}
        </strong>
      </div>
      <div class="ib-row">
        <span class="muted">Spádová vrstva</span>
        <strong data-testid="drainage-thickness">
          {num(r.minThickness ?? 0)}–{num(r.maxThickness ?? 0)} mm, {num(r.volume)} m³
        </strong>
      </div>
    </>
  );
}

export function SlabDrainageSection({ s, slab }: { s: Session; slab: Slab }) {
  if (slab.slabFunction !== 'roof') return null;
  const d = slab.drainage ?? { mode: 'none' as const, slope: DEFAULT_DRAINAGE_SLOPE };
  const set = (p: Record<string, unknown>) => s.run('slab.setDrainage', { slabIds: [slab.id], ...p });
  return (
    <Section title="Spád" info={INFO} testid="slab-drainage">
      <label>
        Druh
        <select
          data-testid="drainage-mode"
          value={d.mode}
          onChange={(e) => set({ mode: e.currentTarget.value })}
        >
          {MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Spád (%)
        <NumberInput testid="drainage-slope" value={d.slope} onSet={(v) => set({ slope: v })} />
      </label>
      <label>
        Nejmenší tloušťka (mm)
        <NumberInput
          testid="drainage-min"
          value={drainageReport(s.model, slab).minThickness ?? 0}
          onSet={(v) => set({ minThickness: v })}
        />
      </label>
      {d.mode === 'plane' && (
        <label>
          Směr stékání (°)
          <NumberInput
            testid="drainage-direction"
            value={d.direction ?? 0}
            onSet={(v) => set({ direction: v })}
          />
        </label>
      )}
      <Drains s={s} slab={slab} />
      <Summary s={s} slab={slab} />
      {flag('plocha-strecha-p4') && <SlabRoofP4 s={s} slab={slab} />}
      <SlabDrainageChecks s={s} slab={slab} />
    </Section>
  );
}
