// Zábradlí v info boxu (katalog-schodiste S3, Ardit info box Zábradlí): u nástroje výchozí nastavení nových
// prvků (metoda, typ, výška, odsazení), u vybraného zábradlí Instance / Typ s Kontrolou ČSN 74 3305, délkou
// a počtem sloupků. Hodnoty jdou do příkazů railing.update / railingType.update (Undo).
import { railingChecks, railingGeometry, type Railing } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { oneStep } from '../../session/history.ts';
import { paramLimits } from '../../session/param-limits.ts';
import { railingDefaults } from '../../session/railing-defaults.ts';
import type { Session } from '../../session/session.ts';
import { InstanceTypeTabs, Section } from '../infobox/Section.tsx';
import { Num, OptNum, Seg } from '../stair/StairFields.tsx';
import { RailingChecks, RailingTypeHeader, RailingTypeSections } from './RailingFields.tsx';
import { common } from '../kit/mixed.tsx';

const METHODS = [
  ['free', 'Volně'],
  ['stair', 'Na schodiště'],
  ['slab', 'Po hraně desky'],
] as const;

/** Nástroj Zábradlí: výchozí nastavení nových zábradlí. */
export function NewRailingInfo({ s }: { s: Session }) {
  const d = railingDefaults(s);
  const set = (k: string, v: unknown) => {
    Object.assign(d, { [k]: v });
    s.changed();
  };
  const t = s.model.railingTypes[d.typeId] ?? Object.values(s.model.railingTypes)[0];
  return (
    <div data-testid="railing-new">
      <Section title="Trasa" testid="railing-method-section">
        <Seg testid="railing-method" value={d.method} items={METHODS} on={(v) => set('method', v)} />
      </Section>
      <Section title="Výška a poloha">
        <OptNum
          label="Výška madla (prázdné = podle ČSN 74 3305)"
          testid="railing-new-height"
          value={d.height}
          placeholder="podle normy"
          rule={paramLimits(s, 'railing.create', 'height')}
          on={(v) => set('height', v)}
        />
        <Num
          label="Odsazení osy od okraje"
          testid="railing-new-offset"
          value={d.offset}
          on={(v) => set('offset', v)}
        />
        <Num
          label="Spodek volné trasy"
          testid="railing-new-base"
          value={d.baseOffset}
          on={(v) => set('baseOffset', v)}
        />
      </Section>
      <Section title="Typ zábradlí">
        <RailingTypeHeader s={s} t={t} pick={(id) => set('typeId', id)} />
      </Section>
      <RailingTypeSections s={s} t={t} />
    </div>
  );
}

const HOSTS: Record<string, string> = { stair: 'schodiště', 'slab-edge': 'hrana desky', free: 'volně' };

/** Hodnota společná vybraným zábradlím; undefined = liší se. */
type Shared = <T>(of: (r: Railing) => T) => T | undefined;

/** Přesah madla na začátku / konci (prázdné = z typu) a prodloužení konců trasy (úchopy, číslo). */
function RailingEndsSection({ of, set }: { of: Shared; set: (k: string, v: unknown) => void }) {
  return (
    <Section
      title="Madlo a konce"
      info="Přesah madla prázdný = z typu (jen na konci na rameni schodiště). Konce trasy prodloužíš / zkrátíš tažením modrých úchopů na koncích, nebo číslem (mm po trase)."
    >
      <OptNum
        label="Přesah madla na začátku"
        testid="railing-sel-ext-start"
        value={of((r) => r.extensionStart)}
        placeholder="z typu"
        on={(v) => set('extensionStart', v)}
      />
      <OptNum
        label="Přesah madla na konci"
        testid="railing-sel-ext-end"
        value={of((r) => r.extensionEnd)}
        placeholder="z typu"
        on={(v) => set('extensionEnd', v)}
      />
      <Num
        label="Prodloužení začátku"
        testid="railing-sel-extend-start"
        value={of((r) => r.extendStart)}
        on={(v) => set('extendStart', v)}
      />
      <Num
        label="Prodloužení konce"
        testid="railing-sel-extend-end"
        value={of((r) => r.extendEnd)}
        on={(v) => set('extendEnd', v)}
      />
    </Section>
  );
}

/** Změna platí všem vybraným zábradlím, jedním krokem Zpět. */
const setterOf = (s: Session, railings: readonly Railing[]) => (k: string, v: unknown) =>
  oneStep(s, 'Upravit zábradlí', () => {
    for (const x of railings) s.run('railing.update', { railingId: x.id, [k]: v });
  });

/** Instance: výška madla (prázdné = podle normy), odsazení osy, spodek volné trasy, Smazat. */
function RailingInstance(props: { s: Session; railings: readonly Railing[]; required: string }) {
  const { s } = props;
  const of: Shared = (f) => common(props.railings, f);
  const set = setterOf(s, props.railings);
  return (
    <>
      <Section title="Výška a poloha">
        <OptNum
          label="Výška madla (prázdné = podle ČSN 74 3305)"
          testid="railing-sel-height"
          value={of((r) => r.height)}
          placeholder={props.required}
          on={(v) => set('height', v)}
        />
        <Num
          label="Odsazení osy od okraje"
          testid="railing-sel-offset"
          value={of((r) => r.offset)}
          on={(v) => set('offset', v)}
        />
        <Num
          label="Spodek volné trasy"
          testid="railing-sel-base"
          value={of((r) => r.baseOffset)}
          on={(v) => set('baseOffset', v)}
        />
      </Section>
      <RailingEndsSection of={of} set={set} />
      <button
        data-testid="railing-delete"
        onClick={() => s.run('railing.delete', { railingIds: props.railings.map((x) => x.id) })}
      >
        Smazat <kbd>Del</kbd>
      </button>
    </>
  );
}

/** Vybraná zábradlí (první z výběru): Instance / Typ. */
export function SelectedRailingInfo({ s, railings }: { s: Session; railings: readonly Railing[] }) {
  const [tab, setTab] = useState<'instance' | 'type'>('instance');
  const r = railings[0];
  if (!r) return null;
  const g = railingGeometry(s.model, r);
  const ok = typeof g !== 'string';
  const t = s.model.railingTypes[r.typeId];
  const info = ok ? (
    <p data-testid="railing-summary">
      Délka {Math.round(g.lengths.real)} mm · sloupků {t?.posts.width ? g.parts.posts.length : 0} · trasa:{' '}
      {r.segments.map((x) => HOSTS[x.kind]).join(' → ')}
    </p>
  ) : (
    <p class="warn">{g}</p>
  );
  return (
    <div data-testid="railing-selected">
      <h2>Zábradlí{railings.length > 1 ? ` (${railings.length})` : ''}</h2>
      <InstanceTypeTabs value={tab} onPick={setTab} />
      <RailingChecks checks={ok ? railingChecks(g) : null} extra={info} />
      {tab === 'instance' ? (
        <RailingInstance s={s} railings={railings} required={ok ? String(g.requiredHeight) : ''} />
      ) : (
        <>
          <Section title="Typ zábradlí (IfcRailingType)">
            <RailingTypeHeader
              s={s}
              t={t}
              mixed={common(railings, (x) => x.typeId) === undefined}
              pick={(id) => setterOf(s, railings)('typeId', id)}
            />
          </Section>
          <RailingTypeSections s={s} t={t} />
        </>
      )}
    </div>
  );
}
