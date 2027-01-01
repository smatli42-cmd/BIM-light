// Ovládání nad plátnem: tracker u kurzoru, štítek nástroje, nabídka na pravé tlačítko,
// pole pro číslo kóty (čitelný tmavý text, pravidla-interakce kóty 5) a hlášky. Plovoucí dialogy jsou
// v kořeni aplikace (FloatingDialogs.tsx).
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { HoverCard } from './HoverCard.tsx';
import { useKeepInside } from './keep-inside.ts';
import { PetPalette } from './PetPalette.tsx';
import { SegmentMenu } from './SegmentMenu.tsx';
import { DimActions } from './DimActions.tsx';
import { confirmValueEdit } from '../session/confirm-edit.ts';
import { ownWindow } from '../interaction/tools/draft-edit/dim-surfaces.ts';
import { useCursor } from './use-session.ts';
import { is3DFocused } from '../view3d/state.ts';
import { selectOnOpen } from './kit/select-on-open.ts';

/** Patří pole / nabídka této ploše? Hlavní okno (surface chybí) kreslí vše kromě ploch s vlastním oknem. */
const mine = (st: { surface?: string } | null, surface?: string) =>
  !!st && (surface ? st.surface === surface : !ownWindow(st.surface));

function ValueEditor({ s, surface }: { s: Session; surface?: string | undefined }) {
  const ref = useRef<HTMLInputElement>(null);
  const ed = s.valueEdit;
  // Hned při vykreslení: číslice napsaná dřív, než by pole dostalo kurzor, by se ztratila (450 → 50).
  useLayoutEffect(() => selectOnOpen(ref.current), [ed]);
  if (!ed || !mine(ed, surface)) return null;
  const close = () => {
    s.valueEdit = null;
    s.changed();
  };
  return (
    <input
      ref={ref}
      class="value-edit"
      data-testid="value-edit"
      style={{ left: `${ed.at.x - 48}px`, top: `${ed.at.y - 13}px` }}
      defaultValue={ed.value}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') close();
        if (e.key !== 'Enter') return;
        const value = e.currentTarget.value;
        close();
        ed.commit(value);
      }}
      onInput={(e) => (ed.typed = e.currentTarget.value)}
      onBlur={() => s.valueEdit === ed && confirmValueEdit(s)}
    />
  );
}

function Menu({ s, surface }: { s: Session; surface?: string | undefined }) {
  const m = s.menu;
  if (!m || !mine(m, surface)) return null;
  return (
    <div
      class="menu"
      data-testid="context-menu"
      style={{ left: `${m.at.x + 8}px`, top: `${m.at.y + 8}px` }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div class="menu-title">{m.title}</div>
      {m.items.map((it) => (
        <button
          key={it.label}
          disabled={it.disabled}
          title={it.why}
          onClick={() => {
            s.menu = null;
            it.action();
            s.changed();
          }}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Tracker({ s }: { s: Session }) {
  const fields = s.tool.tracker();
  const ref = useKeepInside<HTMLDivElement>(s.cursor.screen, { x: 28, y: 24 });
  const bubble = s.tool.bubble?.();
  if (!(fields || bubble) || !s.cursor.inside) return null;
  const { x, y } = s.cursor.screen;
  if (bubble)
    return (
      <div
        ref={ref}
        class="tracker tool-bubble"
        data-testid="tool-bubble"
        style={{ left: `${x + 24}px`, top: `${y + 24}px` }}
      >
        <strong>{bubble.title}</strong>
        <span>{bubble.text}</span>
      </div>
    );
  return (
    <div ref={ref} class="tracker" data-testid="tracker" style={{ left: `${x + 28}px`, top: `${y + 24}px` }}>
      {fields?.map((f) => (
        <div key={f.label} class={f.active ? 'field on' : 'field'} data-testid={`tracker-${f.label}`}>
          <span>{f.label}</span> <b>{f.value}</b>
        </div>
      ))}
    </div>
  );
}

/**
 * Pole čísla / textu a nabídka okna s vlastním plátnem (Editor 2D, razítko) a tlačítko nabídky kóty 2D
 * (standard ručního kreslení 2.21) – stejné komponenty jako v hlavním okně.
 */
export function SurfaceFields({ s, surface }: { s: Session; surface: string }) {
  useCursor(s);
  return (
    <>
      <DimActions s={s} surface={surface} />
      <Menu s={s} surface={surface} />
      <ValueEditor s={s} surface={surface} />
    </>
  );
}

export function CanvasOverlays({ session, surface }: { session: Session; surface?: string }) {
  // Tracker, karta prvku a palety se kreslí u kurzoru a v souřadnicích výřezu (revize 58-1).
  useCursor(session);
  const s = session;
  return (
    <>
      <Tracker s={s} />
      <SegmentMenu s={s} />
      <PetPalette s={s} />
      <HoverCard s={s} />
      {surface && <DimActions s={s} surface={surface} />}
      <Menu s={s} />
      <ValueEditor s={s} />
      {!is3DFocused(s) && <Toasts s={s} />}
    </>
  );
}

/**
 * Hlášky – v aktivním 2D okně, ve 3D okně, když se pracuje v něm (chyba od uživatele 2026-12-11), i v okně
 * editoru skříně, které nemá ostatní překryvy plátna.
 */
export function Toasts({ s }: { s: Session }) {
  return (
    <div class="toasts">
      {s.toasts.map((t) => (
        <div key={t.id} class={`toast ${t.kind}`} data-testid="toast">
          {t.text}
          {t.action && (
            <button data-testid="toast-action" onClick={() => t.action?.run()}>
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
