// Nástroj Základy – pas (maketa N1): výchozí nastavení nových pasů a vstup do okna Založit pod stěnami.
import { groundLevel } from '@bim-light/core';
import {
  footingDefaults,
  newFootingTop,
  newFootingType,
  openUnderWalls,
  type FootingDefaults,
  type FootingMethod,
} from '../../session/footing-state.ts';
import { paramLimits } from '../../session/param-limits.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { NewStatusField } from '../infobox/NewStatus.tsx';
import { Section } from '../infobox/Section.tsx';
import { Button } from '../kit/Button.tsx';
import { AxisButtons, BottomField, EXPECTED_TOP, mm, MmField, TopFields, TypeField } from './fields.tsx';

const setter = (s: Session) => (p: Partial<FootingDefaults>) => (
  Object.assign(footingDefaults(s), p),
  s.changed()
);

function AxisSection({ s }: { s: Session }) {
  const d = footingDefaults(s);
  const type = newFootingType(s);
  const set = setter(s);
  return (
    <Section title="Osa pasu" info="Kde pas leží vůči nosné vrstvě stěny. Odsazení je kladně ven z domu.">
      <AxisButtons
        value={d.axis ?? type?.axis ?? 'center'}
        onPick={(axis) => set({ axis: axis === type?.axis ? null : axis })}
      />
      <div class="ft-two">
        <MmField
          label="Odsazení osy"
          testid="footing-new-offset"
          value={d.offset}
          onSet={(v) => set({ offset: v ?? 0 })}
        />
        <MmField
          label="Přesah konce"
          testid="footing-new-extension"
          title="Přesah volného konce za stěnu; v rohu a v T se pasy spojí"
          value={d.extension ?? type?.endExtension ?? 0}
          rule={{ min: 0 }}
          onSet={(v) => set({ extension: v })}
        />
      </div>
    </Section>
  );
}

function LevelSection({ s }: { s: Session }) {
  const d = footingDefaults(s);
  const floor = s.model.storeys[s.storeyId]?.elevation ?? 0;
  const set = setter(s);
  const depth = groundLevel(s.model, s.storeyId) - (floor + d.bottom);
  return (
    <Section title="Výšky" info="Základová spára je úroveň, na které pas stojí.">
      <TopFields
        value={newFootingTop(s)}
        floor={floor}
        current={floor + EXPECTED_TOP}
        testid="footing-new"
        onSet={(top) => set({ top })}
      />
      <BottomField bottom={d.bottom} floor={floor} testid="footing-new" onSet={(bottom) => set({ bottom })} />
      <p class="muted" data-testid="footing-new-depth">
        Hloubka pod upraveným terénem {mm(depth)} mm
      </p>
    </Section>
  );
}

const METHODS: readonly [FootingMethod, IconName, string][] = [
  ['wall', 'footing', 'Pod stěnou: klik na stěnu'],
  ['line', 'footing-line', 'Volná čára: od bodu k bodu'],
];

function MethodSection({ s }: { s: Session }) {
  const d = footingDefaults(s);
  const set = setter(s);
  return (
    <Section title="Jak se zakládá" info="Pas jde za stěnou, v rohu a v T se pasy spojí samy.">
      <div class="ib-buttons">
        {METHODS.map(([method, icon, label]) => (
          <IconButton
            key={method}
            icon={icon}
            label={label}
            testid={`footing-method-${method}`}
            pressed={d.method === method}
            onClick={() => set({ method })}
          />
        ))}
      </div>
      <p class="muted">
        {d.method === 'wall'
          ? 'Klik na nosnou stěnu založí pas. Klik na volné místo začne čáru.'
          : 'Každý úsek čáry je jeden pas, rohy se spojí samy.'}
      </p>
      {d.method === 'line' && (
        <MmField
          label="Šířka zdi nad pasem (mm)"
          testid="footing-new-line-width"
          title="Šířka zídky nebo plotu, ze které se počítají přesahy typu"
          value={d.lineWidth}
          rule={paramLimits(s, 'footing.create', 'width')}
          onSet={(v) => v !== null && set({ lineWidth: v })}
        />
      )}
    </Section>
  );
}

export function NewFootingInfo({ s }: { s: Session }) {
  const type = newFootingType(s);
  const set = setter(s);
  return (
    <div data-testid="footing-new">
      <TypeField
        s={s}
        value={type?.ref ?? ''}
        testid="footing-new-type"
        onPick={(typeRef) => set({ typeRef })}
      />
      <Button kind="primary" testid="footing-under-walls" onClick={() => openUnderWalls(s)}>
        Založit pod stěnami…
      </Button>
      <NewStatusField s={s} />
      <MethodSection s={s} />
      <AxisSection s={s} />
      <LevelSection s={s} />
    </div>
  );
}
