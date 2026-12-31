// Dělení stupňů v info boxu (navrh-schodiste-2 část 2.4, etapa K1a): počty výšek po ramenech z kostry
// a špendlíky – počet výšek ramene a výška podesty nad nástupem. Pole se generují z popisu parametrů příkazu
// stair.setDivision (STAIR_PIN_FIELDS, základ 15); prázdné pole = dopočítat. Stopa se nemění – co nevyjde,
// ukáže Kontrola s nabídkou oprav.
import { STAIR_PIN_FIELDS, stairGeometry, stepsLabel, type Stair, type StairWalkline } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { SchemaForm } from '../SchemaForm.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { Pick } from './StairFields.tsx';
import { Section } from '../infobox/Section.tsx';

const WALKLINE = [
  ['norm', 'podle normy'],
  ['left', 'od levého okraje'],
  ['right', 'od pravého okraje'],
  ['axis', 'od osy (+ doleva)'],
] as const;

/** Poloha výstupní čáry v rameni; stejné zadání jako AI (stair.setDivision walkline). */
function Walkline({ st, on }: { st: Stair; on: (w: StairWalkline) => void }) {
  const w = st.division.walkline;
  const from = w === 'norm' ? 'norm' : w.from;
  const pick = (v: string) => {
    if (v === 'norm') return on('norm');
    // Nová volba začne obvyklými 300 mm od okraje; v úzkém rameni osou.
    const offset = v === 'axis' ? 0 : Math.min(300, st.width / 2);
    on({ from: v as 'left' | 'right' | 'axis', offset });
  };
  return (
    <>
      <Pick label="Poloha výstupní čáry" testid="stair-walk-from" value={from} items={WALKLINE} on={pick} />
      {w !== 'norm' && (
        <label>
          Vzdálenost (mm)
          <NumberInput
            testid="stair-walk-offset"
            value={w.offset}
            onSet={(offset) => on({ from: w.from, offset })}
          />
        </label>
      )}
    </>
  );
}

const mm = (v: number) => String(Math.round(v));

export function StairDivisionSection({ s, st }: { s: Session; st: Stair }) {
  const g = stairGeometry(s.model, st);
  if (typeof g === 'string') return null;
  const sk = g.skeleton;
  const pin = (args: Record<string, unknown>) => s.run('stair.setDivision', { stairId: st.id, ...args });
  // Podesta k = podesty nad ramenem k (jako v příkazu); špendlík drží první připíchnutá zóna skupiny.
  const landings = sk.flights.slice(0, -1).flatMap((f, k) => {
    const next = sk.flights[k + 1];
    const group = sk.landings.filter((l) => l.zone > f.zone && next && l.zone < next.zone);
    const first = group[0];
    return first ? [{ landing: k + 1, level: first.level, pinned: group.some((l) => l.pinned) }] : [];
  });
  return (
    <Section
      title="Dělení stupňů"
      testid="stair-division"
      info="Počet výšek celkem se mezi ramena rozdělí podle délek zón. Špendlík (počet výšek ramene, výška podesty nad nástupem) platí vždy; prázdné pole = dopočítat. Stopa se sama neposouvá – co nevyjde, ukáže Kontrola s nabídkou oprav."
    >
      <p data-testid="stair-per-flight">
        Výšek: {sk.flights.map((f) => f.risers).join(' + ')}
        {sk.flights.length > 1 ? ` = ${sk.risers}` : ''}
      </p>
      <Walkline st={st} on={(walkline) => pin({ walkline })} />
      {sk.flights.map((f) => {
        const zone = st.footprint[f.zone];
        return (
          <div key={f.index} data-testid={`stair-flight-${f.index + 1}`}>
            <p>
              Rameno {f.index + 1}: {stepsLabel(f.risers, f.rise, f.going)}
            </p>
            <SchemaForm
              fields={{ risers: STAIR_PIN_FIELDS.risers }}
              labels={{ risers: 'Počet výšek (špendlík)' }}
              value={{ risers: zone?.kind === 'flight' ? zone.risers : null }}
              derived={{ risers: String(f.risers) }}
              onChange={(_, v) => pin({ flightRisers: [{ flight: f.index + 1, risers: v }] })}
            />
          </div>
        );
      })}
      {landings.map((l) => (
        <div key={l.landing} data-testid={`stair-landing-${l.landing}`}>
          <SchemaForm
            fields={{ level: STAIR_PIN_FIELDS.level }}
            labels={{ level: `Podesta ${l.landing}: výška nad nástupem (špendlík)` }}
            value={{ level: l.pinned ? l.level : null }}
            derived={{ level: mm(l.level) }}
            onChange={(_, v) => pin({ landingLevels: [{ landing: l.landing, level: v }] })}
          />
        </div>
      ))}
    </Section>
  );
}
