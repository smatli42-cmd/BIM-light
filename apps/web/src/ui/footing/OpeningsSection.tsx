// Prostupy vybraného pasu a nastavení nástroje Prostup základem (Z3, návrh základů 3.9): tvar, rozměr, výška dna
// od ±0,000, označení, co prostupem vede a profese.
import { FOOTING_OPENING_SIZE, openingTexts, type FootingOpening, type FootingSolved } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { footingOpeningDefaults, hoverAlong, hoveredAlong } from '../../session/footing-along.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Input } from '../kit/Input.tsx';
import { MmField, type Update } from './fields.tsx';

type Shape = FootingOpening['shape'];
type Values = Pick<FootingOpening, 'shape' | 'width' | 'height' | 'bottom' | 'name' | 'discipline'>;

function Text(p: {
  label: string;
  testid: string;
  value: string;
  hint?: string;
  onSet: (v: string) => void;
}) {
  return (
    <label>
      {p.label}
      <Input
        data-testid={p.testid}
        value={p.value}
        placeholder={p.hint}
        onChange={(e) => p.onSet(e.currentTarget.value.trim())}
      />
    </label>
  );
}

const SIZE = FOOTING_OPENING_SIZE;

/** Pole společná nástroji a vybranému prostupu; `floor` = podlaha podlaží nad ±0,000. */
function Fields(p: { v: Values; floor: number; testid: string; set: Update }) {
  const { v, set, testid } = p;
  const size = (key: 'width' | 'height') => (n: number | null) => void (n && set({ [key]: n }));
  return (
    <>
      <label>
        Tvar
        <select
          data-testid={`${testid}-shape`}
          value={v.shape}
          onChange={(e) => set({ shape: e.currentTarget.value as Shape })}
        >
          <option value="rect">Obdélník</option>
          <option value="circle">Kruh</option>
        </select>
      </label>
      {v.shape === 'circle' ? (
        <MmField
          label="Průměr (mm)"
          testid={`${testid}-width`}
          value={v.width}
          rule={SIZE}
          onSet={size('width')}
        />
      ) : (
        <div class="ft-two">
          <MmField
            label="Šířka (mm)"
            testid={`${testid}-width`}
            rule={SIZE}
            value={v.width}
            onSet={size('width')}
          />
          <MmField
            label="Výška (mm)"
            testid={`${testid}-height`}
            rule={SIZE}
            value={v.height}
            onSet={size('height')}
          />
        </div>
      )}
      <MmField
        label="Dno od ±0,000 (mm)"
        testid={`${testid}-bottom`}
        value={p.floor + v.bottom}
        onSet={(n) => n !== null && set({ bottom: n - p.floor })}
      />
      <Text
        label="Co jím vede"
        testid={`${testid}-name`}
        hint="kanalizace DN 125"
        value={v.name ?? ''}
        onSet={(name) => set({ name })}
      />
      <Text
        label="Profese"
        testid={`${testid}-discipline`}
        hint="ZTI"
        value={v.discipline ?? ''}
        onSet={(discipline) => set({ discipline })}
      />
    </>
  );
}

/** Info box nástroje Prostup základem. */
export function NewOpeningInfo({ s }: { s: Session }) {
  const d = footingOpeningDefaults(s);
  const floor = s.model.storeys[s.storeyId]?.elevation ?? 0;
  return (
    <div data-testid="footing-opening-new">
      <Section title="Prostup" info="Otvor přes celou šířku pasu pro potrubí. Beton se odečte.">
        <Fields
          v={d}
          floor={floor}
          testid="footing-opening-new"
          set={(p) => (Object.assign(d, p), s.changed())}
        />
        <p class="muted">Klik na pas udělá prostup. Drží vzdálenost od začátku pasu a jde s ním.</p>
      </Section>
    </div>
  );
}

function Opening({ s, f, o }: { s: Session; f: FootingSolved; o: FootingSolved['openings'][number] }) {
  const ids = { footingId: f.footing.id, openingId: o.opening.id };
  const set: Update = (p) => s.run('footing.updateOpening', { ...ids, ...p });
  return (
    <div class="ib-body" data-testid="footing-opening-fields">
      <div class="ft-two">
        <Text
          label="Označení"
          testid="footing-opening-mark"
          value={o.opening.mark}
          onSet={(mark) => mark && set({ mark })}
        />
        <MmField
          label="Osa od začátku"
          testid="footing-opening-at"
          value={o.opening.at}
          onSet={(at) => at !== null && set({ at })}
        />
      </div>
      <Fields v={o.opening} floor={f.floor} testid="footing-opening" set={set} />
      <button data-testid="footing-opening-remove" onClick={() => s.run('footing.removeOpening', ids)}>
        Odebrat prostup
      </button>
    </div>
  );
}

/** Prostupy pasu: řádek jako popisek v půdorysu, klik otevře jeho pole. */
export function OpeningsSection({ s, f }: { s: Session; f: FootingSolved }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Section title="Prostupy" info="Statiku prostupu posoudí statik." testid="footing-openings">
      {f.openings.map((o) => {
        const { id } = o.opening;
        const [name, size] = openingTexts(o);
        return (
          <div key={id} onMouseEnter={() => hoverAlong(s, id)} onMouseLeave={() => hoverAlong(s, null)}>
            <button
              class={hoveredAlong(s) === id ? 'ft-opening lit' : 'ft-opening'}
              data-testid="footing-opening-row"
              aria-expanded={open === id}
              onClick={() => setOpen(open === id ? null : id)}
            >
              <b>{name}</b>
              <small>{size}</small>
            </button>
            {open === id && <Opening s={s} f={f} o={o} />}
          </div>
        );
      })}
    </Section>
  );
}
