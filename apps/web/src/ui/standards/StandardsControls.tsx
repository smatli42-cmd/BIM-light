// Ovládací řádky dialogu Převzít nastavení: výběr zdroje (šablona, projekt v prohlížeči, soubor), rychlé volby
// výběru podle stavu a společný režim při stejném názvu.
import type { CollisionMode, StandardsPreview } from '@bim-light/core';
import { ANY_CHANGE, pickByState, type Picked } from './selection.ts';
import type { SourceOption } from './sources.ts';
import { newsOf, type Direction, type Modes } from './standards-state.ts';
import { MODE_LABELS } from './StandardsTree.tsx';

export function SourceRow(p: {
  direction: Direction;
  options: SourceOption[] | null;
  value: string;
  pick: (key: string) => void;
  fromFile: () => void;
}) {
  const groups = ['Šablony', 'Projekty v prohlížeči'] as const;
  return (
    <div class="template-field standards-row">
      <span>{p.direction === 'from' ? 'Převzít z' : 'Uložit do šablony'}</span>
      <select data-testid="standards-source" value={p.value} onChange={(e) => p.pick(e.currentTarget.value)}>
        <option value="">{p.options ? '— vyberte —' : 'Načítám…'}</option>
        {p.value.startsWith('f:') && <option value={p.value}>Soubor {p.value.slice(2)}</option>}
        {groups.map((g) => {
          const items = p.options?.filter((o) => o.group === g) ?? [];
          return items.length ? (
            <optgroup key={g} label={g}>
              {items.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ) : null;
        })}
      </select>
      {p.direction === 'from' && (
        <button data-testid="standards-file" onClick={p.fromFile}>
          Ze souboru…
        </button>
      )}
    </div>
  );
}

export function QuickPicks(p: {
  preview: StandardsPreview;
  linked: boolean;
  set: (picked: Picked, auto?: Modes) => void;
  hideSame: boolean;
  setHideSame: (v: boolean) => void;
}) {
  const fresh = () => p.set(pickByState(p.preview, ['new']));
  return (
    <div class="standards-quick">
      <button data-testid="standards-pick-changes" onClick={() => p.set(pickByState(p.preview, ANY_CHANGE))}>
        Vše, co se liší
      </button>
      <button data-testid="standards-pick-new" onClick={fresh}>
        Jen nové
      </button>
      {p.linked && (
        <button
          data-testid="standards-pick-template"
          onClick={() => {
            const news = newsOf(p.preview);
            p.set(news.picked, news.auto);
          }}
        >
          Jen změny šablony
        </button>
      )}
      <button onClick={() => p.set({})}>Nic</button>
      <label>
        <input
          type="checkbox"
          checked={p.hideSame}
          onChange={(e) => p.setHideSame(e.currentTarget.checked)}
        />{' '}
        Skrýt stejné
      </label>
    </div>
  );
}

export function ModeRow({ mode, set }: { mode: CollisionMode | ''; set: (m: CollisionMode | '') => void }) {
  return (
    <label class="template-field standards-row">
      Při stejném názvu{' '}
      <select
        data-testid="standards-mode"
        value={mode}
        onChange={(e) => set(e.currentTarget.value as CollisionMode | '')}
      >
        <option value="">podle části (zobrazení a pohledy přepsat, knihovny a typy jen nové)</option>
        {MODE_LABELS.map(([m, label]) => (
          <option key={m} value={m}>
            všude {label}
          </option>
        ))}
      </select>
    </label>
  );
}
