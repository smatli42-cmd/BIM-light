// Oko vrstvy se stavem Normální / Šedá / Skrytá (H1b; pokyn uživatele 13. 12.): levý klik otevře
// malou nabídku tří stavů, druhý klik stav vybere; Esc nebo klik mimo ji zavře. Pravý klik je jen zkratka
// navíc (skrýt / zobrazit). Tečka u oka = podkategorie mají jiný stav (Normální v nabídce je sjednotí).
import { modeOf, type Id, type Layer, type LayerMode, type LayerState } from '@bim-light/core';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MenuItem } from './kit/Menu.tsx';

/** Odstup nabídky od okraje okna. */
const GAP = 4;

const EYE = 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z';

/** Tenká ikona stavu: oko, šedě vyplněné oko, přeškrtnuté oko. */
export function ModeIcon({ mode }: { mode: LayerMode }) {
  const grey = mode === 'halftone';
  return (
    <svg class="layer-ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d={EYE}
        fill={grey ? 'var(--halftone-fill, #e3e6ec)' : 'none'}
        stroke={grey ? 'var(--halftone-ink, #9aa3b2)' : 'currentColor'}
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      {grey ? (
        <circle cx="12" cy="12" r="3.4" fill="var(--halftone-ink, #9aa3b2)" />
      ) : (
        <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6" />
      )}
      {mode === 'hidden' && (
        <path d="M4 4l16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      )}
    </svg>
  );
}

/** Tenký zámek (zamčený / odemčený). */
export function LockIcon({ locked }: { locked: boolean }) {
  return (
    <svg class="layer-ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d={locked ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.6-1.7'} />
      </g>
    </svg>
  );
}

const ITEMS: readonly { mode: LayerMode; label: string; title: string }[] = [
  { mode: 'normal', label: 'Normální', title: 'Normální' },
  { mode: 'halftone', label: 'Šedá', title: 'Barva prolnutá s bílou, pero beze změny' },
  { mode: 'hidden', label: 'Skrytá', title: 'Skrytá' },
];

/** Co oko potřebuje: stav vrstvy, stavy pod ní a zápis. */
export interface ModeEyeProps {
  layer: Layer;
  below: readonly Layer[];
  state(layerId: Id): LayerState;
  set(layerId: Id, patch: { mode: LayerMode }): void;
  setMany(states: Record<Id, { mode: LayerMode }>): void;
}

/** Zavře nabídku na Esc a klik mimo `box`. */
function useDismiss(open: boolean, box: { current: HTMLElement | null }, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => !box.current?.contains(e.target as Node) && close();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('mousedown', out);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', out);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
}

/**
 * Ukáže nabídku v horní vrstvě okna pod okem (`box`), dole v okně nad ním; celá zůstane v okně.
 * Po posunu seznamu nebo změně okna jde za okem.
 */
function usePlace(box: { current: HTMLElement | null }) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [a, el] = [box.current, menu.current];
    if (!a || !el) return;
    el.showPopover();
    const place = () => {
      const r = a.getBoundingClientRect();
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      const above = r.bottom + h > innerHeight - GAP && r.top - h > GAP;
      el.style.left = `${Math.max(GAP, Math.min(r.left, innerWidth - w - GAP))}px`;
      el.style.top = `${Math.max(GAP, above ? r.top - h : Math.min(r.bottom, innerHeight - h - GAP))}px`;
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, []);
  return menu;
}

interface ModeMenuProps {
  box: { current: HTMLElement | null };
  cur: LayerMode;
  mixed: boolean;
  pick: (m: LayerMode) => void;
}

/** Nabídka tří stavů u oka. */
function ModeMenu(p: ModeMenuProps) {
  const { cur, mixed, pick } = p;
  const menu = usePlace(p.box);
  return (
    <div ref={menu} popover="manual" class="layer-mode-menu menu" role="menu" data-testid="layer-mode-menu">
      {ITEMS.map((i) => (
        <MenuItem
          key={i.mode}
          role="menuitemradio"
          checked={cur === i.mode}
          testid={`layer-mode-${i.mode}`}
          title={i.mode === 'normal' && mixed ? 'Vše normálně, i podkategorie' : i.title}
          icon={<ModeIcon mode={i.mode} />}
          label={i.label}
          onClick={() => pick(i.mode)}
        />
      ))}
    </div>
  );
}

export function ModeEye(p: ModeEyeProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useDismiss(open, box, () => setOpen(false));
  const cur = modeOf(p.state(p.layer.id));
  const mixed = cur !== 'hidden' && p.below.some((c) => modeOf(p.state(c.id)) !== 'normal');
  const pick = (mode: LayerMode) => {
    setOpen(false);
    // Normální u vrstvy s jinými podkategoriemi sjednotí celý podstrom (jako dřívější ◐).
    if (mode === 'normal' && mixed)
      p.setMany(Object.fromEntries([p.layer, ...p.below].map((l) => [l.id, { mode: 'normal' as const }])));
    else p.set(p.layer.id, { mode });
  };
  const quick = (e: MouseEvent) => {
    e.preventDefault();
    p.set(p.layer.id, { mode: cur === 'hidden' ? 'normal' : 'hidden' });
  };
  return (
    <span class="layer-eye-box" ref={box}>
      <button
        class="layer-eye"
        data-testid="layer-eye"
        data-mode={cur}
        data-mixed={mixed ? 'true' : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`${ITEMS.find((i) => i.mode === cur)?.label}${mixed ? ' – podkategorie jinak' : ''} (klik = změnit stav, pravý klik = skrýt / zobrazit)`}
        onClick={() => setOpen(!open)}
        onContextMenu={quick}
      >
        <ModeIcon mode={cur} />
        {mixed && <span class="layer-mixed" data-testid="layer-mixed" />}
      </button>
      {open && <ModeMenu box={box} cur={cur} mixed={mixed} pick={pick} />}
    </span>
  );
}
