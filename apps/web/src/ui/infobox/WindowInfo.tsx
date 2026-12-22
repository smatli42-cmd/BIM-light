// Info box vybraného okna / dveří (Ardit přepínač Instance / Typ, katalog okna-dveře 22): instance =
// typ, parapet, označení v popisce, zateplení přes rám, strana otvírání, levé / pravé, stav; typ = parametry typu (WindowTypeFields).
import { handOf, KIND_NAMES, openingSillHeight, type Opening, type WindowType } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { windowUi } from '../../session/window-state.ts';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { WindowTypeFields } from './WindowTypeFields.tsx';
import { WindowTagFields } from './WindowTagFields.tsx';

const STATUS = [
  ['new', 'nový'],
  ['existing', 'stávající'],
  ['demolished', 'bourání'],
] as const;

function TypeSelect({ s, ids, t }: { s: Session; ids: string[]; t: WindowType }) {
  // Okno ve stěně nabízí jen typy do stěny – střešní okno jde jen do střechy (Rozhodl Code 48).
  const types = Object.values(s.model.windowTypes).filter((x) => x.kind === t.kind && !x.roof);
  return (
    <label>
      Typ
      <select
        data-testid="window-type-select"
        value={t.id}
        onChange={(e) => s.run('opening.setFill', { openingIds: ids, typeId: e.currentTarget.value })}
      >
        {types.map((x) => (
          <option key={x.id} value={x.id}>
            {x.mark} – {x.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Flips({ s, ids }: { s: Session; ids: string[] }) {
  const flip = (side: boolean) => s.run('opening.flipFill', { openingIds: ids, side, hand: !side });
  return (
    <div class="row-buttons">
      <button data-testid="window-flip-side" onClick={() => flip(true)}>
        Otvírání na druhou stranu
      </button>
      <button data-testid="window-flip-hand" onClick={() => flip(false)}>
        Levé ↔ pravé
      </button>
    </div>
  );
}

function Instance({ s, ops, t }: { s: Session; ops: Opening[]; t: WindowType }) {
  const first = ops[0] as Opening;
  const ids = ops.map((o) => o.id);
  const update = (k: string, v: unknown) => s.run('opening.update', { openingIds: ids, [k]: v });
  return (
    <div data-testid="window-instance">
      <TypeSelect s={s} ids={ids} t={t} />
      <p>
        Otvor {first.width} × {first.height} mm (z typu) · {first.fill ? handOf(t, first.fill) || '–' : ''}
      </p>
      <label>
        Parapet
        <input
          type="number"
          data-testid="window-sill"
          value={Math.round(openingSillHeight(s.model, first) * 10) / 10}
          onChange={(e) => update('sill', Number(e.currentTarget.value))}
        />
      </label>
      <WindowTagFields s={s} ops={ops} t={t} />
      <Flips s={s} ids={ids} />
      <label>
        Stav
        <select value={first.status} onChange={(e) => update('status', e.currentTarget.value)}>
          {STATUS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <div class="row-buttons">
        <button data-testid="window-open-types" onClick={() => openTypeEditor(s, t.id)}>
          Upravit typ v editoru…
        </button>
        <button
          data-testid="window-remove-fill"
          onClick={() => s.run('opening.removeFill', { openingIds: ids })}
        >
          Jen otvor (odebrat {KIND_NAMES[t.kind]})
        </button>
      </div>
    </div>
  );
}

/** Info box oken / dveří; null, když výběr žádné okno nemá. */
export function WindowInfo({ s, ops }: { s: Session; ops: Opening[] }) {
  const t = ops[0]?.fill ? s.model.windowTypes[ops[0].fill.typeId] : undefined;
  if (!t) return null;
  // Nový panel: typ se mění jen v Editoru typů (záložka s celým formulářem odpadla i u smíšeného výběru).
  if (flag('editor-typu-okna-2'))
    return (
      <section data-testid="sel-window">
        <Instance s={s} ops={ops} t={t} />
      </section>
    );
  const u = windowUi(s);
  const tab = (k: 'instance' | 'type', label: string) => (
    <button
      role="tab"
      data-testid={`window-tab-${k}`}
      aria-selected={u.tab === k}
      class={u.tab === k ? 'active' : ''}
      onClick={() => ((u.tab = k), s.changed())}
    >
      {label}
    </button>
  );
  return (
    <section data-testid="sel-window">
      <h2>
        {t.kind === 'door' ? 'Dveře' : 'Okno'} {t.mark} ({ops.length})
      </h2>
      <span class="te-kinds" role="tablist">
        {tab('instance', 'Instance')}
        {tab('type', 'Typ')}
      </span>
      {u.tab === 'instance' ? <Instance s={s} ops={ops} t={t} /> : <WindowTypeFields s={s} t={t} />}
    </section>
  );
}
