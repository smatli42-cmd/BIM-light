// Editor okna / dveří (katalog okna-dveře 23, princip Ardit Editor okna): režim přes pracovní okno – lišta
// Výběr / Sloupek / Příčka, Zvenku / Zevnitř, Pohled / 3D, Hotovo; uprostřed pohled s kótami nebo 3D
// náhled, vpravo panel členění. Každá změna = příkaz typu (Ctrl+Z vrátí).
import { flag } from '../../flags.ts';
import { EditorFoot } from '../kit/EditorHead.tsx';
import type { WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { closeWindowEditor, windowUi, type WindowEditorState } from '../../session/window-state.ts';
import { useSession } from '../use-session.ts';
import { EditorPanel } from './EditorPanel.tsx';
import { EditorSwitch } from './EditorSwitch.tsx';
import { ElevationView } from './ElevationView.tsx';
import { PlanPreview } from './PlanPreview.tsx';
import { Preview3D } from './Preview3D.tsx';

type Choice<K extends keyof WindowEditorState> = readonly [WindowEditorState[K], string, string][];

const TOOLS: Choice<'tool'> = [
  ['select', 'Výběr', 'Klik na pole ho vybere'],
  ['cols', 'Sloupek', 'Klik do pole ho rozdělí svislým sloupkem'],
  ['stulp', 'Štulp', 'Klik do pole ho rozdělí na dvě křídla bez sloupku (dovírají se na sebe)'],
  ['rows', 'Příčka', 'Klik do pole ho rozdělí vodorovnou příčkou'],
];
const SIDES: Choice<'side'> = [
  ['outside', 'Zvenku', 'Pohled z exteriéru (zrcadlově, otvírání čárkovaně)'],
  ['inside', 'Zevnitř', 'Pohled ze strany otvírání'],
];
const VIEWS: Choice<'view'> = [
  ['2d', 'Pohled', 'Pohled s kótami'],
  ['3d', '3D', '3D náhled – táhni myší, kolečko přibližuje'],
];

function Seg<K extends 'tool' | 'side' | 'view'>({
  s,
  st,
  k,
  items,
}: {
  s: Session;
  st: WindowEditorState;
  k: K;
  items: Choice<K>;
}) {
  return (
    <span class="we-seg">
      {items.map(([v, label, title]) => (
        <button
          key={String(v)}
          data-testid={`we-${k}-${String(v)}`}
          class={st[k] === v ? 'active' : ''}
          title={title}
          onClick={() => ((st[k] = v), s.changed())}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

/**
 * Klávesy v editoru: Esc zavře, Ctrl+Z / Ctrl+Y vrátí / zopakuje změnu typu; nic nejde do výkresu – Zpět se
 * zastaví na otevření editoru (revize 62-1, session/history.ts).
 */
function onKey(s: Session, e: KeyboardEvent) {
  e.stopPropagation();
  const k = e.key.toLowerCase();
  if (e.key === 'Escape') closeWindowEditor(s);
  else if (e.ctrlKey && k === 'z') s.undo();
  else if (e.ctrlKey && k === 'y') s.redo();
  else return;
  s.changed();
}

/** Pohled (nebo 3D) s popiskem strany, půdorys okna a panel vlastností. */
function Body({ s, t, st }: { s: Session; t: WindowType; st: WindowEditorState }) {
  return (
    <div class="we-body">
      <div class="we-center">
        <div class="we-main">
          {st.view === '3d' ? (
            <Preview3D t={t} outside={st.side === 'outside'} />
          ) : (
            <ElevationView s={s} t={t} st={st} />
          )}
          <span class="we-caption">{st.side === 'outside' ? 'Pohled zvenku' : 'Pohled zevnitř'}</span>
        </div>
        {t.kind === 'window' && <PlanPreview s={s} t={t} />}
      </div>
      <EditorPanel s={s} t={t} st={st} />
    </div>
  );
}

export function WindowEditor({ s }: { s: Session }) {
  useSession(s);
  const st = windowUi(s).editor;
  const t = st ? s.model.windowTypes[st.typeId] : undefined;
  if (!st || !t) return null;
  const r7 = flag('rozhrani-editory');
  return (
    <div class="dialog-back">
      <div
        class={`dialog window-editor panel${r7 ? ' dlg-lg we-r7' : ''}`}
        role="dialog"
        aria-label="Editor okna"
        data-testid="window-editor"
        onKeyDown={(e) => onKey(s, e)}
        tabIndex={-1}
      >
        <div class="we-bar">
          <span class="we-title">
            Editor {t.kind === 'door' ? 'dveří' : 'okna'} · typ „{t.name}“
          </span>
          <Seg s={s} st={st} k="tool" items={TOOLS} />
          <Seg s={s} st={st} k="side" items={SIDES} />
          <Seg s={s} st={st} k="view" items={VIEWS} />
          {!r7 && (
            <button class="we-done" data-testid="window-editor-done" onClick={() => closeWindowEditor(s)}>
              Hotovo
            </button>
          )}
        </div>
        <Body s={s} t={t} st={st} />
        {r7 ? (
          <EditorFoot
            start={<EditorSwitch s={s} to="types" typeId={t.id} />}
            onDone={() => closeWindowEditor(s)}
            doneTestid="window-editor-done"
          />
        ) : (
          <EditorSwitch s={s} to="types" typeId={t.id} />
        )}
      </div>
    </div>
  );
}
