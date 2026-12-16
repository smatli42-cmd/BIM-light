// C – paleta nástrojů vlevo (koncepce rozhraní, část 2): jen ikony, bublina = název + zkratka + popis.
// Nástroje ED3 / ED4 jsou po skupinách jedním tlačítkem s nabídkou (PaletteFlyout). Když se paleta ani tak
// nevejde na výšku okna, přejde do více sloupců (Archicad Toolbox) – nikdy se nemusí rolovat (připomínka
// uživatele 2026-12-16: „v levo se musí rolovat hodně dolů“).
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { ToolGroups } from './ToolButtons.tsx';
import { PALETTE } from './tool-defs.ts';

/**
 * Kolik sloupců paleta potřebuje (1–4): v jednom sloupci tlačítka a oddělovače skupin, ve více sloupcích
 * souvislá mřížka bez oddělovačů – podle skutečné výšky tlačítka.
 */
function columnsFor(nav: HTMLElement): number {
  const btn = nav.querySelector<HTMLElement>('.icon-btn');
  const h = (btn?.offsetHeight ?? 34) + 2;
  const groups = [...nav.querySelectorAll<HTMLElement>('.tool-group')];
  const items = groups.reduce((n, g) => n + g.children.length, 0);
  const room = nav.clientHeight - 14;
  if (items * h + groups.length * 14 <= room) return 1;
  for (let c = 2; c < 4; c++) if (Math.ceil(items / c) * h <= room) return c;
  return 4;
}

export function ToolPalette({ s }: { s: Session }) {
  useSession(s);
  const nav = useRef<HTMLElement>(null);
  const [cols, setCols] = useState(1);
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const fit = () => setCols(columnsFor(el));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <nav
      ref={nav}
      class={`palette${cols > 1 ? ' multi-col' : ''}`}
      style={
        cols > 1 ? { width: `${cols * 3.6 + 0.8}rem`, gridTemplateColumns: `repeat(${cols}, auto)` } : {}
      }
      aria-label="Nástroje"
      data-testid="palette"
      data-columns={cols}
    >
      <ToolGroups s={s} groups={PALETTE} />
    </nav>
  );
}
