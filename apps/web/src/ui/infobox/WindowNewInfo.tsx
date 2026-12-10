// Info box nástroje Okno / Dveře (katalog okna-dveře 21): výběr typu projektu nebo šablony z knihovny,
// levé / pravé (mezerník), stav nových prvků. Šablona se do projektu zkopíruje až prvním vložením.
import { WINDOW_TEMPLATES, type WindowKind } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { windowUi } from '../../session/window-state.ts';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { NewStatusField } from './NewStatus.tsx';

const TITLES = { window: 'Nové okno', door: 'Nové dveře' } as const;

/** Rozbalovač typů projektu a šablon (hodnota „t:id“ / „s:klíč“). */
export function WindowTypeSelect({ s, kind, testid }: { s: Session; kind: WindowKind; testid: string }) {
  const u = windowUi(s);
  const c = u.choice[kind];
  const value = 'typeId' in c ? `t:${c.typeId}` : `s:${c.template}`;
  const types = Object.values(s.model.windowTypes).filter((t) => t.kind === kind);
  const tpls = WINDOW_TEMPLATES.filter((t) => t.kind === kind);
  return (
    <select
      data-testid={testid}
      value={value}
      onChange={(e) => {
        const v = e.currentTarget.value;
        u.choice[kind] = v.startsWith('t:') ? { typeId: v.slice(2) } : { template: v.slice(2) };
        s.changed();
      }}
    >
      {types.length > 0 && (
        <optgroup label="Typy v projektu">
          {types.map((t) => (
            <option key={t.id} value={`t:${t.id}`}>
              {t.mark} – {t.name} ({t.width} × {t.height})
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Šablony (knihovna)">
        {tpls.map((t) => (
          <option key={t.key} value={`s:${t.key}`}>
            {t.name} ({t.width} × {t.height})
          </option>
        ))}
      </optgroup>
    </select>
  );
}

export function NewWindowInfo({ s, kind }: { s: Session; kind: WindowKind }) {
  const u = windowUi(s);
  const c = u.choice[kind];
  const typeId = 'typeId' in c ? c.typeId : null;
  return (
    <section data-testid="new-window">
      <h2>{TITLES[kind]}</h2>
      <label>
        Typ
        <WindowTypeSelect s={s} kind={kind} testid="new-window-type" />
      </label>
      <label>
        <input
          type="checkbox"
          data-testid="new-window-mirror"
          checked={u.mirror}
          onChange={() => ((u.mirror = !u.mirror), s.changed())}
        />
        Zrcadlit – levé ↔ pravé <kbd>mezerník</kbd>
      </label>
      <p class="hint">
        Otvírá se na stranu stěny, na které je kurzor. Šablona se prvním vložením zkopíruje do projektu jako
        typ.
      </p>
      {typeId && (
        <button data-testid="new-window-edit" onClick={() => openTypeEditor(s, typeId)}>
          Upravit typ v editoru…
        </button>
      )}
      <NewStatusField s={s} />
    </section>
  );
}
