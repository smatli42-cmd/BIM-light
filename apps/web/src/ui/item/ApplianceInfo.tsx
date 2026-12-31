// Spotřebič v info boxu (STAV-nabytek-spotrebice S1, S2): druh, místnost, skříň
// a hláška niky, údaje typu (zkratka, výrobce, kód, nika, čelo, přípojky) a uvolnění z přihrádky. Vše jde
// příkazy appliance.setType a item.update – stejně jako AI.
import {
  APPLIANCE_CONNECTIONS,
  APPLIANCE_FRONT_NAMES,
  APPLIANCE_FRONTS,
  allApplianceFacts,
  CONNECTION_NAMES,
  slotOf,
  type ApplianceConnection,
  type ApplianceNiche,
  type ApplianceSpec,
  type Item,
  type ItemType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Seg } from '../stair/StairFields.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { NumberInput } from '../NumberInput.tsx';

/** Výchozí nika = běžná vestavná trouba 60 cm. */
const NEW_NICHE: ApplianceNiche = {
  width: { min: 560, max: 568 },
  height: { min: 585, max: 595 },
  depth: 550,
};

export function ApplianceFactsSection({ s, it }: { s: Session; it: Item }) {
  const f = allApplianceFacts(s.model).find((x) => x.id === it.id);
  if (!f) return null;
  return (
    <Section
      title={`Spotřebič – ${f.kind}`}
      info="Údaje kusu: místnost podle polohy, skříň a přihrádka (S2)."
    >
      <div class="muted" data-testid="appliance-room">
        Místnost: {f.room || '–'}
      </div>
      <div class="muted">Rozměry: {f.size} mm</div>
      <div class="muted" data-testid="appliance-cabinet">
        Skříň: {f.cabinet || 'stojí volně'}
      </div>
      {f.nicheMessage && <p data-testid="appliance-niche-message">⚠{f.nicheMessage}</p>}
      {slotOf(it) && (
        <button
          data-testid="appliance-free"
          title="Spotřebič zůstane stát na místě, ale přestane jít s přihrádkou"
          onClick={() => s.run('item.update', { itemId: it.id, mount: { kind: 'free' } })}
        >
          Uvolnit z přihrádky
        </button>
      )}
    </Section>
  );
}

/** Vestavná nika: světlá šířka a výška od – do, nejmenší hloubka; opačné meze příkaz odmítne. */
function Niche({ a, on }: { a: ApplianceSpec; on: (n: ApplianceNiche | null) => void }) {
  const n = a.niche;
  if (!n)
    return (
      <button data-testid="appliance-niche-add" onClick={() => on(NEW_NICHE)}>
        Zadat vestavnou niku
      </button>
    );
  const range = (key: 'width' | 'height', label: string) => (
    <label>
      {label} od – do (mm)
      <span class="cp-row2">
        {(['min', 'max'] as const).map((end) => (
          <NumberInput
            key={end}
            testid={`appliance-niche-${key}-${end}`}
            value={n[key][end]}
            rule={{ min: 0 }}
            onSet={(v) => on({ ...n, [key]: { ...n[key], [end]: v } })}
          />
        ))}
      </span>
    </label>
  );
  return (
    <div data-testid="appliance-niche">
      {range('width', 'Nika – šířka')}
      {range('height', 'Nika – výška')}
      <label>
        Nika – hloubka aspoň (mm)
        <NumberInput
          testid="appliance-niche-depth"
          value={n.depth}
          rule={{ min: 0 }}
          onSet={(depth) => on({ ...n, depth })}
        />
      </label>
      <button data-testid="appliance-niche-remove" onClick={() => on(null)}>
        Bez niky
      </button>
    </div>
  );
}

export function ApplianceTypeSection({ s, type }: { s: Session; type: ItemType }) {
  const a = type.appliance;
  if (!a) return null;
  const set = (p: Record<string, unknown>) => s.run('appliance.setType', { typeId: type.id, ...p });
  const toggle = (c: ApplianceConnection, on: boolean) =>
    set({ connections: on ? [...a.connections, c] : a.connections.filter((x) => x !== c) });
  return (
    <Section title="Údaje spotřebiče" info="Platí pro všechny kusy typu (výkaz Spotřebiče, kontrola niky).">
      <Txt
        label="Zkratka v půdorysu"
        testid="appliance-label"
        value={a.label}
        on={(v) => set({ label: v })}
      />
      <Txt label="Výrobce" testid="appliance-maker" value={a.maker} on={(v) => set({ maker: v })} />
      <Txt label="Kód" testid="appliance-code" value={a.code} on={(v) => set({ code: v })} />
      <Niche a={a} on={(niche) => set({ niche })} />
      <label>
        Čelo
        <Seg
          testid="appliance-front"
          value={a.front}
          items={APPLIANCE_FRONTS.map((f) => [f, APPLIANCE_FRONT_NAMES[f]] as const)}
          on={(v) => set({ front: v })}
        />
      </label>
      <div data-testid="appliance-connections">
        Přípojky:
        {APPLIANCE_CONNECTIONS.map((c) => (
          <label class="check" key={c}>
            <input
              type="checkbox"
              checked={a.connections.includes(c)}
              onChange={(e) => toggle(c, e.currentTarget.checked)}
            />
            {CONNECTION_NAMES[c]}
          </label>
        ))}
      </div>
    </Section>
  );
}
