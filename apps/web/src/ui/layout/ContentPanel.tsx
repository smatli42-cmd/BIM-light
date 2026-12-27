// F – Obsah projektu vpravo a F' – svislá lišta sekcí (koncepce rozhraní, část 2). Křížek panel skryje
// (víc místa pro výkres), ikona sekce ho znovu otevře. Obsah se záložkami Projekt / Pohledy je krok UI3.
// Sekce Nápověda: panel nápovědy (návrh nápovědy N1). Sekce AI: okno AI s vlastním klíčem (etapa K6).
import { useEffect, useState } from 'preact/hooks';
import { helpState } from '../../help/help-state.ts';
import { AiPanel } from '../ai/AiPanel.tsx';
import { aiFromUrl, aiState } from '../../ai/ai-state.ts';
import { Guard } from '../guard/Guard.tsx';
import { HelpPanel } from '../help/HelpPanel.tsx';
import type { Session } from '../../session/session.ts';
import { Contents } from '../content/Contents.tsx';
import { ContentLists } from '../content-list/ContentLists.tsx';
import { flag } from '../../flags.ts';
import { HatchLibrary } from '../HatchLibrary.tsx';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { LayersPanel } from '../LayersPanel.tsx';
import { layerEdit } from '../layers-edit.ts';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { MaterialsPanel } from '../MaterialsPanel.tsx';
import { AppearancesPanel } from '../materials/AppearancesPanel.tsx';
import { useSession } from '../use-session.ts';
import { Splitter } from './Splitter.tsx';
import { ProjectInfoPanel } from '../project-info/ProjectInfoPanel.tsx';
import { Library2D } from '../editor2d/Library2D.tsx';
import { libraryUi, openLibrary } from '../../session/library-state.ts';

type Section =
  | 'contents'
  | 'info'
  | 'layers'
  | 'types'
  | 'materials'
  | 'appearances'
  | 'hatches'
  | 'library2d'
  | 'ai'
  | 'help';
/** Typy se upravují ve vlastním okně Editor typů, ne v panelu. */
const SECTIONS: [Section, IconName, string][] = [
  ['contents', 'contents', 'Obsah'],
  // Informace o projektu (návrh výkresových listů 3.2, V1; schváleno 2026-12-11).
  ['info', 'project-info', 'Informace o projektu'],
  ['layers', 'layers', 'Vrstvy'],
  ['types', 'wall-types', 'Editor typů'],
  ['materials', 'materials', 'Materiály'],
  // Knihovna povrchů k přetažení na plochu ve 3D (navrh-povrchove-srafy 4.7).
  ['appearances', 'surface-pattern', 'Povrchy'],
  ['hatches', 'hatches', 'Šrafy'],
  // Knihovna 2D – symboly Editoru 2D (ED2, přepínač ed2).
  ['library2d', 'draft-polyline', 'Knihovna 2D'],
  ['ai', 'ai', 'AI'],
  // Nápověda (rozhodnutí 2026-11-30, návrh nápovědy 9 bod 1); otevře ji i ?napoveda=<id>.
  ['help', 'book', 'Nápověda'],
];

export function ContentPanel({ s }: { s: Session }) {
  useSession(s);
  const help = helpState(s).request;
  const [open, setOpen] = useState<Section | null>(help > 0 ? 'help' : aiFromUrl() ? 'ai' : 'contents');
  useEffect(() => {
    if (help > 0) setOpen('help');
  }, [help]);
  const aiRequest = aiState(s).request;
  useEffect(() => {
    if (aiRequest > 0) setOpen('ai');
  }, [aiRequest]);
  // ✎ u kombinace vrstev stylu (okno Nastavení zobrazení) otevře panel Vrstvy v režimu úpravy kombinace.
  const layersRequest = layerEdit(s)?.request ?? 0;
  useEffect(() => {
    if (layersRequest > 0) setOpen('layers');
  }, [layersRequest]);
  const title = SECTIONS.find((x) => x[0] === open)?.[2] ?? '';
  return (
    <>
      {open && <Splitter panel="content" dir={-1} />}
      {open && (
        <aside
          class={open === 'contents' && flag('obsah-seznam') ? 'content panel cl-panel' : 'content panel'}
          data-testid="panel"
        >
          <div class="content-head">
            <h2 class="content-title">{title}</h2>
            <IconButton icon="close" label="Skrýt panel" testid="panel-close" onClick={() => setOpen(null)} />
          </div>
          <SectionBody s={s} open={open} />
        </aside>
      )}
      <nav class="sections" aria-label="Sekce panelu">
        {SECTIONS.map(([id, icon, label]) => (
          <IconButton
            key={id}
            icon={icon}
            label={label}
            testid={`tab-${id}`}
            pressed={id === 'types' ? s.typeEditor !== null : open === id}
            onClick={() => (id === 'types' ? openTypeEditor(s) : setOpen(id))}
          />
        ))}
        <IconButton
          icon="library"
          label="Knihovna (nábytek a značky 2D)"
          testid="tab-library"
          pressed={libraryUi(s).open}
          onClick={() => openLibrary(s)}
        />
      </nav>
    </>
  );
}

/** Obsah otevřené sekce panelu. */
function SectionBody({ s, open }: { s: Session; open: Section }) {
  return (
    <>
      {open === 'contents' && (flag('obsah-seznam') ? <ContentLists s={s} /> : <Contents s={s} />)}
      {open === 'info' && (
        <Guard name="Informace o projektu">
          <ProjectInfoPanel s={s} />
        </Guard>
      )}
      {open === 'layers' && <LayersPanel s={s} />}
      {open === 'materials' && <MaterialsPanel s={s} />}
      {open === 'appearances' && <AppearancesPanel s={s} />}
      {open === 'hatches' && <HatchLibrary />}
      {open === 'library2d' && (
        <Guard name="Knihovna 2D">
          <Library2D s={s} />
        </Guard>
      )}
      {open === 'ai' && (
        <Guard name="Okno AI">
          <AiPanel s={s} />
        </Guard>
      )}
      {open === 'help' && <HelpPanel s={s} />}
    </>
  );
}
