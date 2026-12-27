// Organizátor (návrh výkresových listů 3.3, vzor Arditu a Archicadu): sloupce Projekt → Pohledy → Výkresy
// → Export (PDF); výkazy a legendy s přepínačem v3. Tažení: místo → Pohledy uloží pohled; místo
// nebo pohled → výkres / složku / prázdno umístí kresbu (do prázdna nový výkres). Totéž tlačítky Nový výkres
// a Umístit na výkres.
import { organizerViews, pieceDrawingsOf, SHEET_FOLDER_PRESETS, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';
import {
  closeOrganizer,
  dragData,
  noteOf,
  openFromOrganizer,
  organizerState,
  pick,
  place,
  saveAsView,
} from './organizer-actions.ts';
import { PdfExportPanel } from '../pdf-export/PdfExportPanel.tsx';
import { flag } from '../../flags.ts';
import { OrganizerLists } from './OrganizerLists.tsx';
import { Item } from './OrganizerItem.tsx';
import { OrganizerPieces } from './OrganizerPieces.tsx';
import { SheetTree } from './SheetTree.tsx';

function View3DItems({ s }: { s: Session }) {
  return (
    <>
      <li class="muted">3D pohledy</li>
      {Object.values(s.model.views3d)
        .filter((x) => !x.piece)
        .map((x) => (
          <Item
            key={x.id}
            s={s}
            src={{ kind: 'view3d', id: x.id }}
            label={x.name}
            note={noteOf(s.model, { kind: 'view3d', id: x.id })}
            testid={`org-3d-${x.name}`}
          />
        ))}
    </>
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
      {Object.values(m.sections)
        .filter((x) => !x.piece)
        .map((x) => (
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
      {pieceDrawingsOf(m).length > 0 && <li class="muted">Výkresy kusů</li>}
      <OrganizerPieces s={s} />
      <View3DItems s={s} />
      <ScheduleItems s={s} />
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
      {views
        .filter((v) => !v.piece)
        .map((v) => (
          <Item
            key={v.id}
            s={s}
            src={{ kind: v.kind, id: v.id }}
            label={v.name}
            note={v.scaleLabel}
            testid={`org-view-${v.name}`}
            onRemove={
              v.kind === 'view'
                ? undefined
                : () => s.run('organizer.removeView', { source: { kind: v.kind, id: v.id } })
            }
          />
        ))}
      <OrganizerPieces s={s} views />
      {!views.length && (
        <li class="muted">
          Přetáhni sem podlaží (uloží se jako pohled), řez, výkres místnosti (spárořez), výkres kusu nebo 3D
          pohled.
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
    <>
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
      <Button testid="org-new-sheet" onClick={newSheet}>
        Nový výkres
      </Button>
      <Button
        testid="org-place"
        disabled={!src}
        title="Vybraný pohled nebo místo na vybraný výkres (bez výběru do nového výkresu)"
        onClick={() => src && place(s, src, st?.sheetId ? { sheetId: st.sheetId } : { folderId })}
      >
        Umístit na výkres
      </Button>
    </>
  );
}

/** Nápověda v jednom řádku hlavičky (připomínka uživatele 2026-12-17: okno co největší, text nahoře krátce). */
const HINT =
  'Táhni Projekt → Pohledy (uloží pohled), Projekt nebo Pohled → Výkresy (umístí, do prázdna nový výkres). ' +
  'Dvojklik výkres otevře, F2 přejmenuje.';

export function Organizer({ s }: { s: Session }) {
  useSession(s);
  const st = organizerState(s);
  if (!st) return null;
  if (flag('obsah-organizator')) return <OrganizerLists s={s} />;
  const col = (title: string, body: preact.ComponentChildren, note = '') => (
    <section class="org-col">
      <h4>
        {title} <span class="muted">{note}</span>
      </h4>
      {body}
    </section>
  );
  return (
    <Dialog
      title="Organizátor"
      testid="organizer"
      size="lg"
      class="organizer"
      note={<span title={HINT}>{HINT}</span>}
      closeTestid="org-close"
      onClose={() => closeOrganizer(s)}
      footStart={<Actions s={s} />}
      footEnd={
        <Button kind="primary" testid="org-done" onClick={() => closeOrganizer(s)}>
          Hotovo
        </Button>
      }
    >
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
        {col('Export', <PdfExportPanel s={s} />)}
      </div>
    </Dialog>
  );
}
