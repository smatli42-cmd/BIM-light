// Položka sloupců Projekt a Pohledy v Organizátoru: výběr, tažení, přejmenování a odebrání z Pohledů.
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { organizerState, pick, SOURCE_MIME, type PlaceSource } from './organizer-actions.ts';
import { renameSource } from './rename.ts';

const same = (a: PlaceSource | null, b: PlaceSource) =>
  !!a && a.kind === b.kind && a.id === b.id && !a.fromViews === !b.fromViews;

export interface ItemProps {
  s: Session;
  src: PlaceSource;
  label: string;
  /** Celý název k přejmenování, když je v řádku jen krátký (pohled kusu). */
  name?: string;
  /** Nadpis skupiny výkresu kusu / pohled odsazený pod ním. */
  level?: 'group' | 'child';
  note?: string;
  testid: string;
  /** Odebrat ze sloupce Pohledy (řez, výkres místnosti, 3D pohled). */
  onRemove?: (() => void) | undefined;
}

/** Položka: klik vybere, tažení umístí, dvojklik nebo F2 přejmenuje (připomínka k V2-4). */
export function Item(p: ItemProps) {
  const [editing, setEditing] = useState(false);
  const sel = organizerState(p.s)?.source ?? null;
  if (editing)
    return (
      <li>
        <RenameInput
          value={p.name ?? p.label}
          testid="org-rename"
          onCommit={(name) => renameSource(p.s, p.src, name)}
          done={() => setEditing(false)}
        />
      </li>
    );
  return (
    <li class={p.level ? `org-item org-${p.level}` : 'org-item'}>
      <button
        class={same(sel, p.src) ? 'active' : ''}
        data-testid={p.testid}
        title={`${p.name ? `${p.name}\n` : ''}Klik vybere, táhni na výkres, dvojklik nebo F2 přejmenuje`}
        draggable
        onDragStart={(e) => e.dataTransfer?.setData(SOURCE_MIME, JSON.stringify(p.src))}
        onClick={() => pick(p.s, { source: p.src })}
        onDblClick={() => setEditing(true)}
        onKeyDown={(e) => isRenameKey(e) && (e.preventDefault(), setEditing(true))}
      >
        <span class="content-name">{p.label}</span>
        {p.note && <span class="muted">{p.note}</span>}
      </button>
      {p.onRemove && (
        <IconButton
          icon="close"
          label="Odebrat z Pohledů"
          testid={`${p.testid}-remove`}
          onClick={p.onRemove}
        />
      )}
    </li>
  );
}
