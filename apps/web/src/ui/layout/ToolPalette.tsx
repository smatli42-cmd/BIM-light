// C – paleta nástrojů vlevo (koncepce rozhraní, část 2): jen ikony, bublina = název + zkratka + popis.
// Nástroje ED3 / ED4 jsou po skupinách jedním tlačítkem s nabídkou (PaletteFlyout). Když se paleta ani tak
// nevejde na výšku okna, přejde do dvou sloupců (Archicad Toolbox) – okno 1080 px se nemusí rolovat (připomínka
// uživatele 2026-12-16: „v levo se musí rolovat hodně dolů“); jen v nízkém okně (notebook) se roluje.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { MainPalette } from '../palette/MainPalette.tsx';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { ToolGroups } from './ToolButtons.tsx';
import { PALETTE } from './tool-defs.ts';

/** Pod touto výškou okna (px) zůstává jeden sloupec s rolováním: víc sloupců by v nízkém okně ubralo moc kresby. */
const MULTI_COL_MIN_HEIGHT = 800;
/** Šířka jednoho sloupce palety (rem): tlačítko 3,4 + mezera. */
const PALETTE_COL_REM = 3.6;

/**
 * Kolik sloupců paleta potřebuje (1–2): v jednom sloupci tlačítka a oddělovače skupin, ve dvou sloupcích
 * souvislá mřížka bez oddělovačů – podle skutečné výšky tlačítka.
 */
function columnsFor(nav: HTMLElement): number {
  const btn = nav.querySelector<HTMLElement>('.icon-btn');
  const h = (btn?.offsetHeight ?? 34) + 2;
  const groups = [...nav.querySelectorAll<HTMLElement>('.tool-group')];
  const items = groups.reduce((n, g) => n + g.children.length, 0);
  const room = nav.clientHeight - 14;
  if ((nav.ownerDocument.defaultView?.innerHeight ?? 0) < MULTI_COL_MIN_HEIGHT) return 1;
  if (items * h + groups.length * 14 <= room) return 1;
  return 2;
}

/** Paleta C: podle makety (R3, přepínač rozhrani-paleta), jinak dosavadní sloupec ikon. */
export function ToolPalette({ s }: { s: Session }) {
  return flag('rozhrani-paleta') ? <MainPalette s={s} /> : <OldPalette s={s} />;
}

function OldPalette({ s }: { s: Session }) {
  useSession(s);
  const nav = useRef<HTMLElement>(null);
  const [cols, setCols] = useState(1);
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const fit = () => {
      const c = columnsFor(el);
      setCols(c);
      // Druhý sloupec rozšíří paletu a o stejné celé px zúží info box (palette.css, layout.css): výkres
      // zůstane stejně široký a info box nemá zlomkovou šířku (tah dělítka po celých px, rozhrani.spec).
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      el.parentElement?.style.setProperty(
        '--palette-extra',
        `${(c - 1) * Math.round(PALETTE_COL_REM * rem)}px`,
      );
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => {
      ro.disconnect();
      el.parentElement?.style.removeProperty('--palette-extra');
    };
  }, []);
  return (
    <nav
      ref={nav}
      class={`palette${cols > 1 ? ' multi-col' : ''}`}
      aria-label="Nástroje"
      data-testid="palette"
      data-columns={cols}
    >
      <ToolGroups s={s} groups={PALETTE} />
    </nav>
  );
}
