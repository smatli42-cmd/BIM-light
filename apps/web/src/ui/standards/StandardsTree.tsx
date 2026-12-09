// Strom částí a položek dialogu Převzít nastavení (návrh šablon a pohledů 5.1): část jde zaškrtnout celou nebo
// rozbalit a vybrat položky; u každé položky stav proti cíli a co se s ní stane (⚠ přepsaný typ mění prvky).
// Závislosti vybraných položek jsou zaškrtnuté šedě. Režim při stejném názvu jde nastavit po částech.
import type {
  CollisionMode,
  StandardsGroup,
  StandardsPreview,
  StandardsPreviewItem,
  StandardsPreviewPart,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { actionText, partCheck, stateText, toggleItem, togglePart, type Picked } from './selection.ts';

const GROUPS: readonly (readonly [StandardsGroup, string])[] = [
  ['display', 'Zobrazení'],
  ['library', 'Knihovny'],
  ['types', 'Typy'],
  ['views', 'Pohledy'],
];
export const MODE_LABELS: readonly (readonly [CollisionMode, string])[] = [
  ['overwrite', 'přepsat'],
  ['new-only', 'jen nové'],
  ['keep-both', 'ponechat obě „(2)“'],
];

export interface TreeProps {
  readonly preview: StandardsPreview;
  readonly picked: Picked;
  readonly setPicked: (p: Picked) => void;
  readonly setMode: (part: string, mode: CollisionMode) => void;
  /** „projekt“ nebo „šablona“ – kdo položku má. */
  readonly target: string;
  readonly hideSame: boolean;
}

function ItemRow(p: { part: string; item: StandardsPreviewItem; tree: TreeProps }) {
  const { item: i, tree } = p;
  const on = tree.picked[p.part]?.includes(i.id) ?? false;
  const dependency = i.dependency && !on;
  return (
    <li class={`standards-item${i.state === 'same' ? ' same' : ''}`} data-testid="standards-item">
      <label title={dependency ? 'Jde s vybranou položkou, která ji potřebuje' : undefined}>
        <input
          type="checkbox"
          checked={on || dependency}
          disabled={dependency}
          onChange={() => tree.setPicked(toggleItem(tree.picked, p.part, i.id))}
        />{' '}
        {i.name}
      </label>
      <span class={`standards-state ${i.state}`}>{stateText(i.state)}</span>
      <span class={`standards-action${i.action === 'overwrite' ? ' warn' : ''}`}>
        {i.selected ? `${dependency ? 'závislost · ' : ''}${actionText(i, tree.target)}` : ''}
      </span>
    </li>
  );
}

/** „2 nové, 1 se liší“ – stručně, co část nabízí. */
function partNote(part: StandardsPreviewPart): string {
  const fresh = part.items.filter((i) => i.state === 'new').length;
  const other = part.items.filter((i) => i.state !== 'new' && i.state !== 'same').length;
  const note = [fresh ? `${fresh} nové` : '', other ? `${other} se liší` : ''].filter(Boolean).join(', ');
  return note || 'vše stejné';
}

function ModeSelect({ part, tree }: { part: StandardsPreviewPart; tree: TreeProps }) {
  return (
    <select
      data-testid={`standards-mode-${part.key}`}
      title="Co udělat při stejném názvu s jiným obsahem"
      value={part.mode}
      onChange={(e) => tree.setMode(part.key, e.currentTarget.value as CollisionMode)}
    >
      {MODE_LABELS.map(([m, label]) => (
        <option key={m} value={m}>
          {label}
        </option>
      ))}
    </select>
  );
}

function PartHead(p: { part: StandardsPreviewPart; tree: TreeProps; open: boolean; flip: () => void }) {
  const { part, tree, open } = p;
  const check = partCheck(tree.picked, part);
  return (
    <div class="standards-part-head">
      <button
        class="standards-expand"
        aria-expanded={open}
        aria-label={`${open ? 'Sbalit' : 'Rozbalit'} ${part.label}`}
        onClick={p.flip}
      >
        {open ? '▾' : '▸'}
      </button>
      <label>
        <input
          type="checkbox"
          data-testid={`standards-check-${part.key}`}
          checked={check === 'all'}
          ref={(el) => {
            if (el) el.indeterminate = check === 'some';
          }}
          disabled={part.items.length === 0}
          onChange={() => tree.setPicked(togglePart(tree.picked, part))}
        />{' '}
        {part.label} <span class="muted">({part.items.length})</span>
      </label>
      <span class="muted standards-note">{partNote(part)}</span>
      {part.key !== 'globals' && <ModeSelect part={part} tree={tree} />}
    </div>
  );
}

function PartRow({ part, tree }: { part: StandardsPreviewPart; tree: TreeProps }) {
  const changed = part.items.filter((i) => i.state !== 'same').length;
  const [flipped, setFlipped] = useState(false);
  const open = (changed > 0 && changed <= 6) !== flipped;
  const shown = part.items.filter(
    (i) => !tree.hideSame || i.state !== 'same' || i.selected || tree.picked[part.key]?.includes(i.id),
  );
  return (
    <li class="standards-part" data-testid={`standards-part-${part.key}`}>
      <PartHead part={part} tree={tree} open={open} flip={() => setFlipped(!flipped)} />
      {open && (
        <ul class="standards-items">
          {shown.map((i) => (
            <ItemRow key={i.id} part={part.key} item={i} tree={tree} />
          ))}
          {shown.length === 0 && (
            <li class="muted">Vše stejné jako {tree.target === 'projekt' ? 'v projektu' : 'v šabloně'}.</li>
          )}
        </ul>
      )}
      {part.unavailable.length > 0 && (
        <p class="muted standards-unavailable" data-testid="standards-unavailable">
          Přeskočí se: {part.unavailable.map((u) => `${u.name} (${u.reason})`).join(', ')}
        </p>
      )}
    </li>
  );
}

export function StandardsTree(tree: TreeProps) {
  return (
    <div class="standards-tree" data-testid="standards-tree">
      {GROUPS.map(([group, label]) => {
        const parts = tree.preview.parts.filter((p) => p.group === group);
        if (!parts.length) return null;
        return (
          <section key={group}>
            <div class="content-group">{label}</div>
            <ul class="standards-parts">
              {parts.map((part) => (
                <PartRow key={part.key} part={part} tree={tree} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
