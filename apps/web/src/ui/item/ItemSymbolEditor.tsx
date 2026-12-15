// Okno Editor značky typu předmětu (STAV-predmety P2 4, Rozhodl Code 8–9; vzor Revit symbolické čáry rodiny
// a Archicad 2D symbol objektu): podrobnost, nástroje Vybrat / Čára / Obdélník / Oblouk / Výplň, role čáry,
// Smazat, Obnovit generovanou. Každá změna je jeden příkaz itemType.setSymbol; Ctrl+Z / Ctrl+Y v okně ji vrátí /
// zopakuje (klávesy z okna nejdou do výkresu, jako v editoru okna).
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Seg } from '../stair/StairFields.tsx';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { useSession } from '../use-session.ts';
import {
  closeSymbolEditor,
  currentSymbol,
  deleteSelectedShape,
  finishSymbolDraft,
  resetSymbol,
  setEditor,
  symbolEditor,
  symbolHistory,
  type SymbolEditorState,
} from './symbol-editor-state.ts';
import { SymbolCanvas } from './SymbolCanvas.tsx';
import { flag } from '../../flags.ts';
import { ShapeSurfaceView } from '../shape-editor/ShapeSurfaceView.tsx';
import { symbolDoc } from './symbol-doc.ts';

const DETAILS = [
  ['coarse', 'Hrubá'],
  ['medium', 'Střední'],
  ['fine', 'Jemná'],
] as const;
const TOOLS = [
  ['select', 'Vybrat'],
  ['line', 'Čára'],
  ['rect', 'Obdélník'],
  ['arc', 'Oblouk'],
  ['fill', 'Výplň'],
] as const;
const ROLES = [
  ['outline', 'Obrys'],
  ['inner', 'Vnitřní'],
  ['hidden', 'Zakrytá'],
] as const;
const HINTS: Readonly<Record<string, string>> = {
  select: 'Klik vybere čáru nebo výplň, Delete ji smaže.',
  line: 'Klikej body; dvojklik nebo Enter dokončí, klik do prvního bodu čáru uzavře.',
  rect: 'Dva protilehlé rohy.',
  arc: 'Začátek, bod na oblouku, konec.',
  fill: 'Klikej body obrysu výplně; dvojklik nebo Enter dokončí.',
};

/** Společná plocha (A3a): kreslení a Esc / Enter / Delete obslouží plocha; okno jen Zpět / Znovu a zavření. */
function onSurfaceKey(s: Session, e: KeyboardEvent) {
  e.stopPropagation();
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) symbolHistory(s, k === 'y');
  if (e.key === 'Escape') closeSymbolEditor(s);
}

function onKey(s: Session, e: KeyboardEvent) {
  if (flag('atyp-a3a')) return onSurfaceKey(s, e);
  e.stopPropagation();
  const st = symbolEditor(s);
  const k = e.key.toLowerCase();
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (k === 'z' || k === 'y')) symbolHistory(s, k === 'y');
  if (e.key === 'Enter') {
    e.preventDefault();
    finishSymbolDraft(s);
  }
  if (e.key === 'Delete') deleteSelectedShape(s);
  if (e.key === 'Escape') {
    if (st?.draft.length) setEditor(s, { draft: [] });
    else closeSymbolEditor(s);
  }
}

type Props = { s: Session; st: SymbolEditorState };

function Head({ s, st }: Props) {
  const sym = currentSymbol(s, st);
  const type = s.model.itemTypes[st.typeId];
  if (!sym || !type) return null;
  return (
    <div class="find-head">
      <strong>{`Značka typu ${type.mark} ${type.name}`}</strong>
      <span class="muted" data-testid="item-symbol-state">
        {sym.custom
          ? `Vlastní značka ${sym.width} × ${sym.depth} mm – natáhne se na rozměr kusu.`
          : 'Generovaná ze šablony – první úprava ji převezme jako vlastní.'}
      </span>
      <IconButton
        icon="close"
        label="Zavřít"
        testid="item-symbol-close"
        onClick={() => closeSymbolEditor(s)}
      />
    </div>
  );
}

function Tools({ s, st }: Props) {
  return (
    <div class="item-symbol-bar">
      <Seg
        testid="item-symbol-detail"
        value={st.detail}
        items={DETAILS}
        on={(v) => setEditor(s, { detail: v as typeof st.detail })}
      />
      {!flag('atyp-a3a') && (
        <Seg
          testid="item-symbol-tool"
          value={st.tool}
          items={TOOLS}
          on={(v) => setEditor(s, { tool: v as typeof st.tool })}
        />
      )}
      <Seg
        testid="item-symbol-role"
        value={st.role}
        items={ROLES}
        on={(v) => setEditor(s, { role: v as typeof st.role })}
      />
    </div>
  );
}

function Actions({ s, st }: Props) {
  const sym = currentSymbol(s, st);
  if (!sym) return null;
  return (
    <div class="item-symbol-bar">
      <span class="muted">{HINTS[st.tool]}</span>
      <button
        data-testid="item-symbol-delete"
        disabled={st.selected < 0}
        onClick={() => deleteSelectedShape(s)}
      >
        Smazat
      </button>
      <button data-testid="item-symbol-reset" disabled={!sym.custom} onClick={() => resetSymbol(s)}>
        Obnovit generovanou
      </button>
    </div>
  );
}

/** Lišta pod plochou (A3a): jen Obnovit generovanou – kreslení a mazání má plocha. */
function SurfaceActions({ s, st }: Props) {
  const sym = currentSymbol(s, st);
  return (
    <div class="item-symbol-bar">
      <button data-testid="item-symbol-reset" disabled={!sym?.custom} onClick={() => resetSymbol(s)}>
        Obnovit generovanou
      </button>
    </div>
  );
}

export function ItemSymbolEditor({ s }: { s: Session }) {
  useSession(s);
  const st = symbolEditor(s);
  return st ? <Dialog s={s} st={st} /> : null;
}

/** Okno si po otevření vezme fokus – klávesy (Esc, Enter, Delete, Ctrl+Z) jdou do okna, ne do výkresu. */
function Dialog({ s, st }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Hned po vykreslení (ne až po malbě): Esc stisknutý těsně po otevření už jde do okna.
  useLayoutEffect(() => ref.current?.focus(), [st.typeId]);
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && closeSymbolEditor(s)}>
      <div
        class="dialog item-symbol-editor panel"
        role="dialog"
        aria-label="Značka typu předmětu"
        data-testid="item-symbol-editor"
        tabIndex={-1}
        ref={ref}
        onKeyDown={(e) => onKey(s, e)}
      >
        <Head s={s} st={st} />
        <Tools s={s} st={st} />
        {flag('atyp-a3a') ? (
          <ShapeSurfaceView s={s} doc={() => symbolDoc(s, st)} testid="item-symbol-surface" />
        ) : (
          <>
            <SymbolCanvas s={s} st={st} />
            <Actions s={s} st={st} />
          </>
        )}
        {flag('atyp-a3a') && <SurfaceActions s={s} st={st} />}
      </div>
    </div>
  );
}
