// Organizátor se stejnými seznamy jako panel Obsah (navrh-obsah 2.9, OB5, maketa organizator()): Projekt → Pohledy →
// Výkresy → Export. Řádky jde vybrat i přetáhnout na složku a na výkres; tlačítko dole umístí vybrané z obou sloupců.
import { SHEET_FOLDER_PRESETS, sheetName, sheetNumber } from '@bim-light/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { pdfState } from '../../session/pdf-export.ts';
import type { Session } from '../../session/session.ts';
import { ListPanel } from '../content-list/ListPanel.tsx';
import type { ListTab } from '../content-list/list-state.ts';
import { ListMenu, type OpenMenu } from '../content-list/menu.tsx';
import { viewsWord } from '../content-list/types.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { PdfExportPanel } from '../pdf-export/PdfExportPanel.tsx';
import { useSession } from '../use-session.ts';
import { closeOrganizer, openFromOrganizer, organizerState, pick } from './organizer-actions.ts';
import { pickedSources, pickStore, placeMany } from './organizer-picks.ts';
import { SheetTree } from './SheetTree.tsx';
import type { Renaming } from './tree-ctx.ts';

const HINT =
  'Založ výkres a přetáhni na něj pohledy, nebo je vyber a umísti tlačítkem. Dvojklik výkres otevře, F2 přejmenuje.';

/** Prázdný výkres ve vybrané složce, vybraný pro umisťování. */
function newSheet(s: Session) {
  const r = s.run('sheet.create', { folderId: organizerState(s)?.folderId ?? null });
  const id = r.ok ? r.created[0] : undefined;
  if (id) pick(s, { sheetId: id });
  return id;
}

function Actions({ s, rename }: { s: Session; rename: (id: string) => void }) {
  const st = organizerState(s);
  const folderId = st?.folderId ?? null;
  const sources = pickedSources(s);
  const sheet = st?.sheetId ? s.model.sheets[st.sheetId] : undefined;
  const where = sheet ? sheetNumber(s.model, sheet) || sheetName(s.model, sheet) : 'nový výkres';
  const create = () => {
    const id = newSheet(s);
    if (id) rename(id);
  };
  const place = () => {
    const id = placeMany(s, sources, sheet ? { sheetId: sheet.id } : { folderId });
    if (id && !sheet) rename(id);
  };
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
      <Button testid="org-new-sheet" onClick={create}>
        Nový výkres
      </Button>
      <Button
        testid="org-place"
        disabled={!sources.length}
        title="Vybrané řádky na vybraný výkres (bez výběru do nového výkresu)"
        onClick={place}
      >
        {sources.length ? `Umístit ${viewsWord(sources.length)} na ${where}` : 'Umístit na výkres'}
      </Button>
    </>
  );
}

/** Sloupce Projekt a Pohledy: hledání mají společné, nabídku ⋯ jednu. */
function Lists({ s }: { s: Session }) {
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const openMenu = useMemo(
    () => (m: OpenMenu, toggle: boolean) => setMenu((old) => (toggle && old?.anchor === m.anchor ? null : m)),
    [],
  );
  const orgs = useMemo(() => {
    const opened = () => closeOrganizer(s);
    return {
      project: { store: pickStore(s, 'project'), opened },
      views: { store: pickStore(s, 'views'), opened },
    };
  }, [s]);
  const col = (tab: ListTab, title: string) => (
    <section class="org-col org-list" data-testid={`org-col-${tab}`}>
      <h4>{title}</h4>
      <div class="cl">
        <ListPanel {...{ s, tab, query, setQuery, openMenu }} setTab={() => undefined} org={orgs[tab]} />
      </div>
    </section>
  );
  return (
    <>
      {col('project', 'Projekt')}
      {col('views', 'Pohledy')}
      {menu && (
        <div class="cl org-menu">
          <ListMenu menu={menu} onClose={() => setMenu(null)} />
        </div>
      )}
    </>
  );
}

/** Export vedle výkresů, v užším okně sbalený pod nimi, ať je vidět dost výkresů (OB6). */
const NARROW = '(max-width: 1439px)';

function ExportColumn({ s }: { s: Session }) {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  // Běžící export a jeho výsledek musí být vidět.
  const { run, outcome } = pdfState(s);
  const [open, setOpen] = useState(!!run || !!outcome);
  useEffect(() => {
    const q = matchMedia(NARROW);
    const on = () => setNarrow(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  const shown = !narrow || open;
  return (
    <section class={`org-col org-export${shown ? '' : ' closed'}`}>
      <h4>
        {narrow ? (
          <button
            class="org-export-toggle"
            data-testid="org-export-toggle"
            aria-expanded={open}
            title={open ? 'Sbalit export' : 'Export výkresů do PDF: co, jak a tlačítko Exportovat'}
            onClick={() => setOpen(!open)}
          >
            <Icon name="chevron-right" size={14} />
            Export
          </button>
        ) : (
          'Export'
        )}
      </h4>
      {shown && <PdfExportPanel s={s} />}
    </section>
  );
}

function Sheets({ s, rename }: { s: Session; rename: Renaming }) {
  const st = organizerState(s);
  return (
    <section class="org-col org-list" data-testid="org-col-sheets">
      <div class="cl">
        <SheetTree
          s={s}
          org
          selected={st?.sheetId ?? null}
          folder={st?.folderId ?? null}
          rename={rename}
          onPick={(sheetId, folderId) => pick(s, { sheetId, folderId })}
          onPickFolder={(folderId) => pick(s, { folderId, sheetId: null })}
          onOpen={(id) => openFromOrganizer(s, id)}
          onNew={() => newSheet(s)}
          opened={() => closeOrganizer(s)}
        />
      </div>
    </section>
  );
}

function OrganizerWindow({ s }: { s: Session }) {
  const rename = useState<string | null>(null);
  return (
    <Dialog
      title="Organizátor"
      testid="organizer"
      size="lg"
      class="organizer"
      note={<span title={HINT}>{HINT}</span>}
      closeTestid="org-close"
      onClose={() => closeOrganizer(s)}
      footStart={<Actions s={s} rename={rename[1]} />}
      footEnd={
        <Button kind="primary" testid="org-done" onClick={() => closeOrganizer(s)}>
          Hotovo
        </Button>
      }
    >
      <div class="org-cols">
        <Lists s={s} />
        <div class="org-right">
          <Sheets s={s} rename={rename} />
          <ExportColumn s={s} />
        </div>
      </div>
    </Dialog>
  );
}

export function Organizer({ s }: { s: Session }) {
  useSession(s);
  return organizerState(s) ? <OrganizerWindow s={s} /> : null;
}
