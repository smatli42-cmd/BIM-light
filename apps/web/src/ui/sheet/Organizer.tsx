// Organizátor se stejnými seznamy jako panel Obsah (navrh-obsah 2.9, OB5, maketa organizator()): Projekt → Pohledy →
// Výkresy → Export. Řádky jde vybrat i přetáhnout na složku a na výkres; tlačítko dole umístí vybrané z obou sloupců.
import { SHEET_FOLDER_PRESETS, sheetName, sheetNumber } from '@bim-light/core';
import { useMemo, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { ListPanel } from '../content-list/ListPanel.tsx';
import type { ListTab } from '../content-list/list-state.ts';
import { ListMenu, type OpenMenu } from '../content-list/menu.tsx';
import { viewsWord } from '../content-list/types.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { PdfExportPanel } from '../pdf-export/PdfExportPanel.tsx';
import { useSession } from '../use-session.ts';
import { closeOrganizer, openFromOrganizer, organizerState, pick } from './organizer-actions.ts';
import { pickedSources, pickStore, placeMany } from './organizer-picks.ts';
import { SheetTree } from './SheetTree.tsx';

const HINT =
  'Vyber řádky a umísti je tlačítkem, nebo je přetáhni doprava (do prázdna nový výkres). ' +
  'Dvojklik výkres otevře, F2 přejmenuje.';

function Actions({ s }: { s: Session }) {
  const st = organizerState(s);
  const folderId = st?.folderId ?? null;
  const sources = pickedSources(s);
  const sheet = st?.sheetId ? s.model.sheets[st.sheetId] : undefined;
  const where = sheet ? sheetNumber(s.model, sheet) || sheetName(s.model, sheet) : 'nový výkres';
  const newSheet = () => {
    const r = s.run('sheet.create', { folderId });
    if (r.ok && r.created[0]) pick(s, { sheetId: r.created[0] });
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
      <Button testid="org-new-sheet" onClick={newSheet}>
        Nový výkres
      </Button>
      <Button
        testid="org-place"
        disabled={!sources.length}
        title="Vybrané řádky na vybraný výkres (bez výběru do nového výkresu)"
        onClick={() => placeMany(s, sources, sheet ? { sheetId: sheet.id } : { folderId })}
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

export function Organizer({ s }: { s: Session }) {
  useSession(s);
  const st = organizerState(s);
  if (!st) return null;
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
        <Lists s={s} />
        <section class="org-col org-sheets" data-testid="org-col-sheets">
          <h4>
            Výkresy <span class="muted">kreseb</span>
          </h4>
          <SheetTree
            s={s}
            selected={st.sheetId}
            onPick={(sheetId, folderId) => pick(s, { sheetId, folderId })}
            onPickFolder={(folderId) => pick(s, { folderId, sheetId: null })}
            onOpen={(id) => openFromOrganizer(s, id)}
          />
        </section>
        <section class="org-col org-export">
          <h4>Export</h4>
          <PdfExportPanel s={s} />
        </section>
      </div>
    </Dialog>
  );
}
