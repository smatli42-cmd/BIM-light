// Organizátor (návrh výkresových listů 3.3, vzor Arditu a Archicadu): sloupce Projekt → Pohledy → Výkresy
// → Export (připravujeme); výkazy a legendy s přepínačem v3. Tažení: místo → Pohledy uloží pohled; místo
// nebo pohled → výkres / složku / prázdno umístí kresbu (do prázdna nový výkres). Totéž tlačítky Nový výkres
// a Umístit na výkres.
import { organizerViews, SHEET_FOLDER_PRESETS, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { flag } from '../../flags.ts';
import { useSession } from '../use-session.ts';
import {
  closeOrganizer,
  dragData,
  openFromOrganizer,
  organizerState,
  pick,
  place,
  saveAsView,
  SOURCE_MIME,
  type PlaceSource,
} from './organizer-actions.ts';
import { SheetTree } from './SheetTree.tsx';
import { renameSource } from './rename.ts';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';

const same = (a: PlaceSource | null, b: PlaceSource) => !!a && a.kind === b.kind && a.id === b.id;

interface ItemProps {
  s: Session;
  src: PlaceSource;
  label: string;
  note?: string;
  testid: string;
  /** Odebrat ze sloupce Pohledy (řez, výkres místnosti). */
  onRemove?: (() => void) | undefined;
}

/** Položka: klik vybere, tažení umístí, dvojklik nebo F2 přejmenuje (připomínka k V2-4). */
function Item(p: ItemProps) {
  const [editing, setEditing] = useState(false);
  const sel = organizerState(p.s)?.source ?? null;
  if (editing)
    return (
      <li>
        <RenameInput
          value={p.label}
          testid="org-rename"
          onCommit={(name) => renameSource(p.s, p.src, name)}
          done={() => setEditing(false)}
        />
      </li>
    );
  return (
    <li class="org-item">
      <button
        class={same(sel, p.src) ? 'active' : ''}
        data-testid={p.testid}
        title="Klik vybere, táhni na výkres, dvojklik nebo F2 přejmenuje"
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

function ProjectColumn({ s }: { s: Session }) {
  const m = s.model;
  const storeys = Object.values(m.storeys).sort((a, b) => b.elevation - a.elevation);
  return (
    <ul class="content-list" data-testid="org-project">
      <li class="muted">Podlaží</li>
      {storeys.map((x) => (
        <Item
          key={x.id}
          s={s}
          src={{ kind: 'storey', id: x.id }}
          label={x.name}
          testid={`org-storey-${x.name}`}
        />
      ))}
      <li class="muted">Řezy a pohledy</li>
      {Object.values(m.sections).map((x) => (
        <Item
          key={x.id}
          s={s}
          src={{ kind: 'section', id: x.id }}
          label={x.name}
          note={`1:${x.scale}`}
          testid={`org-section-${x.name}`}
        />
      ))}
      <li class="muted">Výkresy místností</li>
      {Object.values(m.roomElevations).map((x) => (
        <Item
          key={x.id}
          s={s}
          src={{ kind: 'roomElevation', id: x.id }}
          label={x.name}
          note={`1:${x.scale}`}
          testid={`org-room-${x.name}`}
        />
      ))}
      {flag('v3') && <ScheduleItems s={s} />}
    </ul>
  );
}

/** Výkazy a legendy (V3): táhnou se na výkres jako kresba (tabulka v mm papíru, bez měřítka). */
function ScheduleItems({ s }: { s: Session }) {
  const list = Object.values(s.model.schedules).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  return (
    <>
      <li class="muted">Výkazy a legendy</li>
      {list.map((x) => (
        <Item
          key={x.id}
          s={s}
          src={{ kind: 'schedule', id: x.id }}
          label={x.name}
          testid={`org-schedule-${x.name}`}
        />
      ))}
    </>
  );
}

function ViewsColumn({ s }: { s: Session }) {
  const views = organizerViews(s.model);
  const drop = (e: DragEvent) => {
    const d = dragData(e);
    if (!d.source) return;
    e.preventDefault();
    saveAsView(s, d.source);
  };
  return (
    <ul class="content-list" data-testid="org-views" onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      {views.map((v) => (
        <Item
          key={v.id}
          s={s}
          src={{ kind: v.kind, id: v.id }}
          label={v.name}
          note={`1:${v.scale}`}
          testid={`org-view-${v.name}`}
          onRemove={
            v.kind === 'view'
              ? undefined
              : () => s.run('organizer.removeView', { source: { kind: v.kind, id: v.id } })
          }
        />
      ))}
      {!views.length && (
        <li class="muted">
          Přetáhni sem podlaží (uloží se jako pohled), řez nebo výkres místnosti (spárořez).
        </li>
      )}
    </ul>
  );
}

function Actions({ s }: { s: Session }) {
  const st = organizerState(s);
  const folderId: Id | null = st?.folderId ?? null;
  const newSheet = () => {
    const r = s.run('sheet.create', { folderId });
    if (r.ok && r.created[0]) pick(s, { sheetId: r.created[0] });
  };
  const src = st?.source;
  return (
    <div class="storey-actions">
      <select
        data-testid="org-new-folder"
        value=""
        onChange={(e) =>
          e.currentTarget.value && s.run('sheetFolder.create', { preset: e.currentTarget.value })
        }
      >
        <option value="">+ Složka…</option>
        {SHEET_FOLDER_PRESETS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.prefix} {p.name}
          </option>
        ))}
      </select>
      <button data-testid="org-new-sheet" onClick={newSheet}>
        Nový výkres
      </button>
      <button
        data-testid="org-place"
        disabled={!src}
        title="Vybraný pohled nebo místo na vybraný výkres (bez výběru do nového výkresu)"
        onClick={() => src && place(s, src, st?.sheetId ? { sheetId: st.sheetId } : { folderId })}
      >
        Umístit na výkres
      </button>
      <span class="spacer" />
      <button data-testid="org-done" onClick={() => closeOrganizer(s)}>
        Hotovo
      </button>
    </div>
  );
}

export function Organizer({ s }: { s: Session }) {
  useSession(s);
  const st = organizerState(s);
  if (!st) return null;
  const col = (title: string, body: preact.ComponentChildren, note = '') => (
    <section class="org-col">
      <h4>
        {title} <span class="muted">{note}</span>
      </h4>
      {body}
    </section>
  );
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && closeOrganizer(s)}>
      <div
        class="dialog organizer panel"
        role="dialog"
        aria-label="Organizátor"
        data-testid="organizer"
        onKeyDown={(e) => (e.stopPropagation(), e.key === 'Escape' && closeOrganizer(s))}
      >
        <div class="find-head">
          <strong>Organizátor</strong>
          <IconButton icon="close" label="Zavřít" testid="org-close" onClick={() => closeOrganizer(s)} />
        </div>
        <p class="muted">
          Tažení: Projekt → Pohledy (podlaží se uloží jako pohled); Projekt nebo Pohled → Výkresy umístí na
          výkres (do prázdna nový výkres). Dvojklik na výkres ho otevře, F2 přejmenuje.
        </p>
        <div class="org-cols">
          {col('Projekt', <ProjectColumn s={s} />)}
          {col('Pohledy', <ViewsColumn s={s} />, 'měř.')}
          {col(
            'Výkresy',
            <SheetTree
              s={s}
              selected={st.sheetId}
              onPick={(sheetId, folderId) => pick(s, { sheetId, folderId })}
              onPickFolder={(folderId) => pick(s, { folderId, sheetId: null })}
              onOpen={(id) => openFromOrganizer(s, id)}
            />,
            'kreseb',
          )}
          {col('Export', <p class="muted">(připravujeme)</p>)}
        </div>
        <Actions s={s} />
      </div>
    </div>
  );
}
