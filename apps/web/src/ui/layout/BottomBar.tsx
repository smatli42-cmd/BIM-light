// G – spodní lišta zobrazení aktivního okna (koncepce rozhraní, část 2 G, podle vzoru) v jednom řádku
// (připomínka uživatele 2026-11-30): zoom, okna, trasování, přichytávání, vrstvy, Kóty do, nabídka
// „Zobrazení ⋯“ (méně používané volby + co se nevešlo), vpravo nápověda nástroje (zkrácená „…“, celá
// v bublině) a souřadnice. Lišta se nezalamuje; přetečení řídí overflow.ts.
import type { Cabinet, CustomTemplate } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import { activeSection } from '../../interaction/section/surface.ts';
import { activeSite } from '../../interaction/site/surface.ts';
import { clearHeightStatus } from '../../session/ceiling-view.ts';
import { fieldHint } from '../../session/field-hint.ts';
import { groupHint } from '../../session/group-inner.ts';
import { shownView, windowSheet } from '../../session/section-windows.ts';
import { sitePicks, siteSheetHint } from '../../session/site-ui.ts';
import type { Session } from '../../session/session.ts';
import { LayerGroup, ZoomGroup } from '../bottom/groups.tsx';
import { TraceGroup } from '../bottom/trace.tsx';
import { SnapMenu } from '../bottom/SnapMenu.tsx';
import { lookToggles, OverridesMenu } from '../bottom/look.tsx';
import { WindowsGroup } from '../bottom/windows.tsx';
import { PhaseMenu, StructureMenu } from '../bottom/phase.tsx';
import { MoreMenu, type MoreRow } from '../bottom/MoreMenu.tsx';
import { useOverflow } from '../bottom/overflow.ts';
import { EditorBar } from '../cabinet-editor/EditorBar.tsx';
import { editedCabinet } from '../cabinet-editor/in-front.ts';
import { assemblySoftHint } from '../cabinet-menu/hints.ts';
import { assemblyHint, editedAssembly } from '../../session/assembly-editor.ts';
import { editedTemplate } from '../../session/template-editor.ts';
import { TemplateBar } from '../template-editor/TemplateBar.tsx';
import { PensDialog } from '../bottom/PensDialog.tsx';
import { useCursor, useSession } from '../use-session.ts';
import { terrainUnderMouse } from '../../session/terrain-look.ts';
import { terrainSelected } from '../../session/terrain-ui.ts';
import { cycleStatus } from '../../session/pick-cycle.ts';
import { view3dToggles } from '../../view3d/BottomGroup.tsx';
import { CutPlane, HatchScale } from '../ViewControls.tsx';
import { layerDragHint } from '../layers/drag-hint.ts';

/** Položky lišty zleva doprava (popisek = řádek v „Zobrazení ⋯“, když se nevejdou). */
function barEntries(s: Session): MoreRow[] {
  return [
    { id: 'zoom', label: 'Přiblížení', node: <ZoomGroup s={s} /> },
    { id: 'windows', label: 'Rozvržení oken', node: <WindowsGroup s={s} /> },
    // Jiné podlaží se do situace nepodkládá.
    ...(shownView(s).kind === 'site'
      ? []
      : [{ id: 'trace', label: 'Trasování', node: <TraceGroup s={s} /> }]),
    { id: 'snap', label: 'Přichytávání', node: <SnapMenu s={s} /> },
    { id: 'layers', label: 'Vrstvy', node: <LayerGroup s={s} /> },
  ];
}

/** Pořadí, v jakém položky ustupují do „Zobrazení ⋯“ (poslední ustoupí první). */
// „Kóty do“ je v info boxu (Vrstvy a kóty, revize rozhraní R5), ve spodní liště ne.
const PRIORITY = ['zoom', 'snap', 'layers', 'trace', 'windows'] as const;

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
  const asm = editedAssembly(s);
  const hint = asm
    ? (assemblySoftHint(s, asm) ?? assemblyHint(s, asm))
    : (layerDragHint(s) ??
      s.elevationEdit.status ??
      cycleStatus(s) ??
      groupHint(s) ??
      (s.tool.id === 'select' ? siteSheetHint(s.model, windowSheet(s, s.active)) : null) ??
      (activeSite(s)?.tool ?? activeSection(s)?.tool ?? s.tool).hint());
  // Najetí na pole panelu vlastností: název pole a co dělá (maketa panelu trámů, pravidlo 12).
  const field = fieldHint(s);
  const clear = clearHeightStatus(s);
  return (
    <>
      <span class="hint" data-testid="hint" data-flex title={field ? field.join(' – ') : hint}>
        {field ? (
          <>
            <b>{field[0]}</b> – {field[1]}
          </>
        ) : (
          hint
        )}
      </span>
      {clear && (
        <span class="muted status-info" data-fixed data-testid="status-clear-height">
          {clear}
        </span>
      )}
      <span class="muted status-info" data-fixed>
        {terrainUnderMouse(s, w) ?? `X ${Math.round(w.x)} Y ${Math.round(w.y)}`} · výběr{' '}
        {activeSite(s) ? sitePicks(s) : s.selection.ids().length + (terrainSelected(s) ? 1 : 0)}
      </span>
    </>
  );
}

/** Lišta podle toho, co je před uživatelem: výkres, nebo editor skříně (R7). */
export function BottomBar({ s }: { s: Session }) {
  useSession(s);
  const c = editedCabinet(s);
  const t = editedTemplate(s);
  if (t) return <TemplateEditorBar s={s} t={t} />;
  return c ? <CabinetBar s={s} c={c} /> : <DrawingBar s={s} />;
}

function TemplateEditorBar({ s, t }: { s: Session; t: CustomTemplate }) {
  const [pens, setPens] = useState(false);
  return (
    <>
      <TemplateBar s={s} t={t} toggles={lookToggles(s, () => setPens(true))} rows={menuRows(s)} />
      {pens && <PensDialog s={s} onClose={() => setPens(false)} />}
    </>
  );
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
  const { hidden, measure } = useOverflow(bar, PRIORITY);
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
