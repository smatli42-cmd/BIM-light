// Nástroj Elektro v info boxu (návrh elektro K2 3.3, E2a): typ ze seznamu po skupinách (přístroje, zařízení,
// svítidla, rozvaděče – jako knihovna v Arditu), výška osazení (prázdné = výška typu) a označení nových
// prvků. Mimo sadu Elektro nabídne přepnutí okna na ni.
import { ELECTRO_FAMILIES, offeredElectroTypes, withElectroType, type ElectroFamily } from '@bim-light/core';
import { electroDefaults, electroTypeFor } from '../../session/electro-defaults.ts';
import { currentSet, switchSet } from '../../session/sets.ts';
import { sadaOkna } from '../../session/sada-okna.ts';
import { windowSet } from '../../session/window-set.ts';
import type { Session } from '../../session/session.ts';
import { NewStatusField } from '../infobox/NewStatus.tsx';
import { Section } from '../infobox/Section.tsx';
import { TextField } from '../infobox/RoomFields.tsx';
import { ElectroTypeCard } from './ElectroTypeCard.tsx';
import { typedNumber } from '../kit/typed-number.ts';

/** Napsaná výška osazení: prázdné = podle typu (null), nečíslo se nezapíše. */
export function setHeight(text: string, set: (height: number | null) => void) {
  const v = text.trim() ? typedNumber(text) : null;
  if (v === null || Number.isFinite(v)) set(v);
}

export const FAMILY_NAMES: Readonly<Record<ElectroFamily, string>> = {
  device: 'Přístroje',
  equipment: 'Zařízení',
  light: 'Svítidla',
  board: 'Rozvaděče',
  ceiling: 'Zařízení v podhledu',
};

function TypePick({ s }: { s: Session }) {
  const d = electroDefaults(s);
  const types = offeredElectroTypes(s.model);
  return (
    <label>
      Typ
      <select
        data-testid="electro-new-type"
        value={electroTypeFor(s) ?? ''}
        onChange={(e) => {
          d.typeId = e.currentTarget.value || null;
          s.changed();
        }}
      >
        {ELECTRO_FAMILIES.map((f) => (
          <optgroup key={f} label={FAMILY_NAMES[f]}>
            {types
              .filter((t) => t.family === f)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function SetNotice({ s }: { s: Session }) {
  const style = Object.values(s.model.display.styles).find((x) => x.name === 'Elektro');
  const ws = sadaOkna() ? windowSet(s) : null;
  if (!style || (ws?.view.styleId ?? currentSet(s)) === style.id) return null;
  const pick = ws?.pick ?? ((id: string) => switchSet(s, id));
  return (
    <p class="hint" data-testid="electro-new-set">
      Značky elektra ukazuje sada Elektro.{' '}
      <button type="button" data-testid="electro-new-set-switch" onClick={() => pick(style.id)}>
        Přepnout na Elektro
      </button>
    </p>
  );
}

const MarkField = ({ value, on }: { value: string; on: (mark: string) => void }) => (
  <TextField label="Označení" testid="electro-new-mark" value={value} onSet={(v) => on(v.trim())} />
);

export function NewElectroInfo({ s }: { s: Session }) {
  const d = electroDefaults(s);
  const id = electroTypeFor(s);
  const type = id ? withElectroType(s.model, id).electroTypes[id] : undefined;
  const set = (p: Partial<typeof d>) => {
    Object.assign(d, p);
    s.changed();
  };
  const wall = type?.mount === 'wall';
  return (
    <div data-testid="electro-new">
      <Section
        title="Elektro"
        info={
          wall
            ? 'Klik u líce stěny (do 300 mm) vloží prvek na bližší líc; mezerník přehodí stranu.'
            : 'Klik do místnosti vloží prvek; u středu místnosti se přichytí, Shift = volný bod.'
        }
      >
        <SetNotice s={s} />
        <TypePick s={s} />
        {id && (
          <ElectroTypeCard
            s={s}
            typeId={id}
            copyLabel="Kopie typu pro nové značky"
            onCopy={(copy) => {
              const typeId = copy();
              if (typeId) set({ typeId });
            }}
          />
        )}
        {type?.defaultHeight !== null && (
          <TextField
            label={`Výška osazení (prázdné = ${type?.defaultHeight ?? ''})`}
            testid="electro-new-height"
            value={d.height === null ? '' : String(d.height)}
            onSet={(v) => setHeight(v, (height) => set({ height }))}
          />
        )}
        <MarkField value={d.mark} on={(mark) => set({ mark })} />
        <NewStatusField s={s} />
      </Section>
    </div>
  );
}
