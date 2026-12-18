// G – spodní lišta zobrazení aktivního okna (koncepce rozhraní, část 2 G, podle vzoru) v jednom řádku
// (připomínka uživatele 2026-11-30): zoom, okna, trasování, přichytávání, vrstvy, Kóty do, nabídka
// „Zobrazení ⋯“ (méně používané volby + co se nevešlo), vpravo nápověda nástroje (zkrácená „…“, celá
// v bublině) a souřadnice. Lišta se nezalamuje; přetečení řídí overflow.ts.
import type { Cabinet } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { LayerGroup, SnapGroup, ZoomGroup } from '../bottom/groups.tsx';
import { TraceGroup } from '../bottom/trace.tsx';
import { FKeyToggles } from '../bottom/FKeyToggles.tsx';
import { lookToggles, OverridesMenu } from '../bottom/look.tsx';
import { WindowsGroup } from '../bottom/windows.tsx';
import { PhaseMenu, StructureMenu } from '../bottom/phase.tsx';
import { MoreMenu, type MoreRow } from '../bottom/MoreMenu.tsx';
import { useOverflow } from '../bottom/overflow.ts';
import { EditorBar } from '../cabinet-editor/EditorBar.tsx';
import { editedCabinet } from '../cabinet-editor/in-front.ts';
import { PensDialog } from '../bottom/PensDialog.tsx';
import { useCursor, useSession } from '../use-session.ts';
import { cycleStatus } from '../../session/pick-cycle.ts';
import { view3dToggles } from '../../view3d/BottomGroup.tsx';
import { AnnotationGroup, CutPlane, HatchScale } from '../ViewControls.tsx';
import { flag } from '../../flags.ts';

/** Položky lišty zleva doprava (popisek = řádek v „Zobrazení ⋯“, když se nevejdou). */
function barEntries(s: Session): MoreRow[] {
  return [
    { id: 'zoom', label: 'Přiblížení', node: <ZoomGroup s={s} /> },
    { id: 'windows', label: 'Rozvržení oken', node: <WindowsGroup s={s} /> },
    { id: 'trace', label: 'Trasování', node: <TraceGroup s={s} /> },
    { id: 'snap', label: 'Přichytávání', node: <SnapGroup s={s} /> },
    {
      id: 'fkeys',
      label: 'F-klávesy',
      node: (
        <div class="tool-group fkeys">
          <FKeyToggles s={s} prefix="bar" compact />
        </div>
      ),
    },
    { id: 'layers', label: 'Vrstvy', node: <LayerGroup s={s} /> },
    { id: 'annotation', label: '', node: <AnnotationGroup s={s} /> },
  ].filter((e) => e.id !== 'annotation' || !R5_HIDES_ANNOTATION());
}

/** R5: „Kóty do“ je v info boxu (Vrstvy a kóty), ve spodní liště ne (maketa Schváleno). */
const R5_HIDES_ANNOTATION = () => flag('rozhrani-infobox');

/** Pořadí, v jakém položky ustupují do „Zobrazení ⋯“ (poslední ustoupí první). */
const PRIORITY = ['zoom', 'snap', 'annotation', 'layers', 'trace', 'windows', 'fkeys'] as const;
const priority = () => (R5_HIDES_ANNOTATION() ? PRIORITY.filter((id) => id !== 'annotation') : PRIORITY);

/** Volby jen v nabídce (méně používané; připomínka uživatele 2026-11-30). */
function menuRows(s: Session): MoreRow[] {
  return [
    { id: 'overrides', label: 'Grafické přepisy', node: <OverridesMenu s={s} /> },
    { id: 'structure', label: 'Konstrukční zobrazení', node: <StructureMenu s={s} /> },
    { id: 'phase', label: 'Fáze (rekonstrukce)', node: <PhaseMenu s={s} /> },
    { id: 'hatch', label: 'Měřítko šraf', node: <HatchScale s={s} label="×" /> },
    { id: 'cut', label: 'Rovina řezu (mm)', node: <CutPlane s={s} label="" /> },
  ];
}

/**
 * Nápověda nástroje a souřadnice kurzoru: jediná část lišty, která se překresluje při pohybu myši
 * (revize 58-1); zbytek lišty jen při změně stavu.
 */
function Status({ s }: { s: Session }) {
  useCursor(s);
  const w = s.cursor.world;
  // Kandidát Tabu (pravidla-interakce: Výběr – Tab) má přednost před nápovědou nástroje; nad oknem výkresu
  // obkladu jeho nápověda (počátek spárořezu, zóny).
  const hint = s.elevationEdit.status ?? cycleStatus(s) ?? s.tool.hint();
  return (
    <>
      <span class="hint" data-testid="hint" data-flex title={hint}>
        {hint}
      </span>
      <span class="muted status-info" data-fixed>
        X {Math.round(w.x)} Y {Math.round(w.y)} · výběr {s.selection.walls.length}
      </span>
    </>
  );
}

/** Lišta podle toho, co je před uživatelem: výkres, nebo editor skříně (R7). */
export function BottomBar({ s }: { s: Session }) {
  useSession(s);
  const c = editedCabinet(s);
  return c ? <CabinetBar s={s} c={c} /> : <DrawingBar s={s} />;
}

function CabinetBar({ s, c }: { s: Session; c: Cabinet }) {
  const [pens, setPens] = useState(false);
  return (
    <>
      <EditorBar s={s} c={c} toggles={lookToggles(s, () => setPens(true))} rows={menuRows(s)} />
      {pens && <PensDialog s={s} onClose={() => setPens(false)} />}
    </>
  );
}

function DrawingBar({ s }: { s: Session }) {
  const bar = useRef<HTMLElement>(null);
  const [pens, setPens] = useState(false);
  const { hidden, measure } = useOverflow(bar, priority());
  const entries = barEntries(s);
  return (
    <footer class="bottombar" data-testid="bottombar" ref={bar}>
      {entries
        .filter((e) => !hidden.includes(e.id))
        .map((e) => (
          <span key={e.id} class="bar-entry" ref={measure(e.id)}>
            {e.node}
          </span>
        ))}
      <span class="bar-entry" data-fixed>
        <MoreMenu
          toggles={[...lookToggles(s, () => setPens(true)), ...view3dToggles(s)]}
          rows={menuRows(s)}
          overflow={entries.filter((e) => hidden.includes(e.id))}
        />
      </span>
      <Status s={s} />
      {pens && <PensDialog s={s} onClose={() => setPens(false)} />}
    </footer>
  );
}
