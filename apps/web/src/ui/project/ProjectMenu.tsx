// Nabídka Soubor v horní liště (sekce 17): Nový (ze šablony), Uložit jako šablonu…, Šablony…, Převzít nastavení…,
// Uložit do šablony…, Otevřít…, Uložit, Uložit jako…, Verze, Exportovat IFC,
// výběr do souboru a ze souboru (kopie mezi projekty), Připojit / Odpojit AI (most naživo), Poslední projekty.
import type { ArchiveMeta } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { browserArchive } from '../../platform/project-platform.ts';
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { openFile, openRecent, removeProject, saveFile, versionTime } from './actions.ts';
import { VersionsDialog } from './VersionsDialog.tsx';
import { NewProjectDialog } from '../templates/NewProjectDialog.tsx';
import { SaveTemplateDialog } from '../templates/SaveTemplateDialog.tsx';
import { TemplatesDialog } from '../templates/TemplatesDialog.tsx';
import { newerTemplate } from '../standards/sources.ts';
import { StandardsDialog } from '../standards/StandardsDialog.tsx';
import { exportIfcFile } from '../ExportIfc.tsx';
import { pasteFromFile, saveSelectionFile } from '../../interaction/clip-share.ts';
import { connectAi, disconnectAi, liveLink } from '../../ai/live/live-link.ts';

const RECENT = 8;

function Recent({ s, close }: { s: Session; close: () => void }) {
  const [list, setList] = useState<ArchiveMeta[] | null>(null);
  const reload = () =>
    void browserArchive
      .projects()
      .then((l) => setList(l.filter((m) => m.key !== projectState(s).key).slice(0, RECENT)))
      .catch(() => setList([]));
  useEffect(reload, []);
  if (!list) return <div class="muted recent-empty">Načítám…</div>;
  if (list.length === 0) return <div class="muted recent-empty">Žádné další projekty v prohlížeči</div>;
  return (
    <ul class="recent-list" data-testid="recent-list">
      {list.map((m) => (
        <li key={m.key}>
          <button
            role="menuitem"
            data-testid="recent-item"
            title={m.fileName ? `Soubor ${m.fileName}` : 'Jen v prohlížeči (zatím neuložen do souboru)'}
            onClick={() => (close(), void openRecent(s, m.key))}
          >
            <span>{m.fileName?.replace(/\.bim$/i, '') ?? (m.sample ? `Ukázka – ${m.name}` : m.name)}</span>
            <span class="muted">
              {versionTime(m.updatedAt)}
              {m.dirty ? ' · neuloženo' : ''}
            </span>
          </button>
          <button
            class="recent-remove"
            title="Smazat z prohlížeče (soubor na disku zůstane)"
            aria-label={`Smazat ${m.name} z prohlížeče`}
            onClick={() => void removeProject(s, m.key, m.name).then(reload)}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}

type Dialog = 'new' | 'save-template' | 'templates' | 'standards-from' | 'standards-to';

/** Šablona projektu má v prohlížeči novější verzi: nabídka to řekne u Převzít nastavení (nic se nepřebírá samo). */
function useTemplateNews(s: Session, open: boolean) {
  const [news, setNews] = useState<{ name: string; from: number } | null>(null);
  useEffect(() => {
    if (open) void newerTemplate(s.model.project.templateRef).then(setNews);
  }, [open]);
  return news;
}

function MenuDialog({ dialog, s, onClose }: { dialog: Dialog; s: Session; onClose: () => void }) {
  if (dialog === 'new') return <NewProjectDialog s={s} onClose={onClose} />;
  if (dialog === 'save-template') return <SaveTemplateDialog s={s} onClose={onClose} />;
  if (dialog === 'templates') return <TemplatesDialog s={s} onClose={onClose} />;
  return <StandardsDialog s={s} direction={dialog === 'standards-from' ? 'from' : 'to'} onClose={onClose} />;
}

export function ProjectMenu({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const news = useTemplateNews(s, open);
  const closeDialog = () => setDialog(null);
  const close = () => setOpen(false);
  const item = (testid: string, label: string, run: () => void, shortcut?: string) => (
    <button role="menuitem" data-testid={testid} onClick={() => (close(), run())}>
      <span>{label}</span>
      {shortcut && <span class="muted">{shortcut}</span>}
    </button>
  );
  return (
    <div class="settings-menu project-menu">
      <button
        data-testid="project-menu"
        title="Soubor: nový projekt, otevřít, uložit"
        onClick={() => setOpen(!open)}
      >
        Soubor ▾
      </button>
      {open && (
        <div class="settings-list panel" role="menu">
          {item('project-new', 'Nový…', () => setDialog('new'))}
          {item('project-open', 'Otevřít…', () => void openFile(s))}
          {item('project-save', 'Uložit', () => void saveFile(s), 'Ctrl+S')}
          {item('project-save-as', 'Uložit jako…', () => void saveFile(s, true), 'Ctrl+Shift+S')}
          {item('project-versions', 'Verze v prohlížeči…', () => setVersions(true))}
          {item('template-save-as', 'Uložit jako šablonu…', () => setDialog('save-template'))}
          {item('templates', 'Šablony…', () => setDialog('templates'))}
          {item(
            'standards-apply',
            'Převzít nastavení…',
            () => setDialog('standards-from'),
            news ? `šablona má změny od verze ${news.from}` : undefined,
          )}
          {item('standards-save', 'Uložit do šablony…', () => setDialog('standards-to'))}
          {item('export-ifc', 'Exportovat IFC', () => exportIfcFile(s))}
          {item('clip-save', 'Uložit výběr do souboru…', () => void saveSelectionFile(s))}
          {item('clip-open', 'Vložit ze souboru…', () => void pasteFromFile(s))}
          {liveLink.status === 'off'
            ? item('live-connect', 'Připojit AI', () => void connectAi(s))
            : item('live-disconnect-menu', 'Odpojit AI', disconnectAi)}
          <div class="content-group">Poslední projekty</div>
          <Recent s={s} close={close} />
        </div>
      )}
      {versions && <VersionsDialog s={s} onClose={() => setVersions(false)} />}
      {dialog && <MenuDialog dialog={dialog} s={s} onClose={closeDialog} />}
    </div>
  );
}
