// Okno / dveře ve společném info boxu – smíšený výběr s jinými prvky a celá skupina (samotná okna a dveře mají
// panel ui/window-panel/): typ, parapet, označení v popisce, zateplení přes rám, strana otvírání, stav.
import { handOf, KIND_NAMES, openingSillHeight, type Opening, type WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { WindowTagFields } from './WindowTagFields.tsx';
import { Input } from '../kit/Input.tsx';
import { common, MIXED, MixedOption } from '../kit/mixed.tsx';
import { typedNumber } from '../kit/typed-number.ts';

const STATUS = [
  ['new', 'nový'],
  ['existing', 'stávající'],
  ['demolished', 'bourání'],
] as const;

function TypeSelect({ s, ops, t }: { s: Session; ops: Opening[]; t: WindowType }) {
  // Typ okna dostanou jen okna, typ dveří jen dveře (výběr může být smíšený).
  const alike = ops.filter((o) => o.fill && s.model.windowTypes[o.fill.typeId]?.kind === t.kind);
  const ids = alike.map((o) => o.id);
  const typeId = common(alike, (o) => o.fill?.typeId);
  // Okno ve stěně nabízí jen typy do stěny – střešní okno jde jen do střechy (Rozhodl Code 48).
  const types = Object.values(s.model.windowTypes).filter((x) => x.kind === t.kind && !x.roof);
  return (
    <label>
      Typ
      <select
        data-testid="window-type-select"
        value={typeId ?? MIXED}
        onChange={(e) => s.run('opening.setFill', { openingIds: ids, typeId: e.currentTarget.value })}
      >
        <MixedOption on={typeId === undefined} />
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
  const sill = common(ops, (o) => Math.round(openingSillHeight(s.model, o) * 10) / 10);
  const size = common(ops, (o) => `${o.width} × ${o.height}`);
  const status = common(ops, (o) => o.status);
  const update = (k: string, v: unknown) => s.run('opening.update', { openingIds: ids, [k]: v });
  return (
    <div data-testid="window-instance">
      <TypeSelect s={s} ops={ops} t={t} />
      <p>
        {size ? `Otvor ${size} mm (z typu)` : 'Otvory různých rozměrů (z typu)'}
        {ops.length === 1 && first.fill ? ` · ${handOf(t, first.fill) || '–'}` : ''}
      </p>
      <label>
        Parapet
        <Input
          type="number"
          data-testid="window-sill"
          value={sill ?? ''}
          mixed={sill === undefined}
          onChange={(e) => {
            const v = typedNumber(e.currentTarget.value);
            if (Number.isFinite(v)) update('sill', v);
          }}
        />
      </label>
      <WindowTagFields s={s} ops={ops} t={t} />
      <Flips s={s} ids={ids} />
      <label>
        Stav
        <select value={status ?? MIXED} onChange={(e) => update('status', e.currentTarget.value)}>
          <MixedOption on={status === undefined} />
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

/** Hodnoty oken / dveří ve společném info boxu; null, když výběr žádné okno nemá. */
export function WindowInfo({ s, ops }: { s: Session; ops: Opening[] }) {
  const t = ops[0]?.fill ? s.model.windowTypes[ops[0].fill.typeId] : undefined;
  if (!t) return null;
  return (
    <section data-testid="sel-window">
      <Instance s={s} ops={ops} t={t} />
    </section>
  );
}
