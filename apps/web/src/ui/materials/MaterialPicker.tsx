// Jeden výběr materiálu pro všechny editory (rozhodnutí uživatele 2026-12-08): seznam materiálů projektu
// a tlačítko „…“, které otevře záložku Materiály (nový, z knihovny, úprava) a vybraný materiál vrátí
// stejnou funkcí `onPick` jako výběr ze seznamu.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { startMaterialPick } from '../../session/material-pick.ts';

export interface MaterialPickerProps {
  readonly s: Session;
  /** Id materiálu; '' = prázdná volba (`empty`). */
  readonly value: string;
  readonly onPick: (materialId: Id | '') => void;
  /** Popisek prázdné volby (např. „jako typ“); bez něj prázdná volba není. */
  readonly empty?: string;
  readonly testid?: string;
  /** Co se vybírá – nápis v okně Materiály. */
  readonly label?: string;
}

export function MaterialPicker(p: MaterialPickerProps) {
  const mats = Object.values(p.s.model.materials).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const more = () => startMaterialPick(p.s, p.value || null, p.label ?? 'materiál', (id) => p.onPick(id));
  return (
    <span class="material-picker">
      <select
        data-testid={p.testid}
        title={p.label ?? 'Materiál'}
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value)}
      >
        {p.empty !== undefined && <option value="">{p.empty}</option>}
        {mats.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        class="material-more"
        data-testid={p.testid ? `${p.testid}-more` : 'material-more'}
        title="Materiály… (nový, z knihovny, úprava)"
        onClick={more}
      >
        …
      </button>
    </span>
  );
}

/** Výběr materiálu s popiskem (pole formuláře). */
export function MaterialField(p: MaterialPickerProps & { readonly title: string; readonly pic?: string }) {
  const { title, pic, ...rest } = p;
  return (
    <label data-pic={pic}>
      {title}
      <MaterialPicker label={title.toLowerCase()} {...rest} />
    </label>
  );
}
