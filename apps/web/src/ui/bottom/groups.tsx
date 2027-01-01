// Skupiny spodní lišty (koncepce rozhraní, část 2 G): zoom, vrstvy (trasování: trace.tsx, přichytávání: SnapMenu.tsx).
import { zoomTo } from '../../interaction/keyboard.ts';
import { activeSection } from '../../interaction/section/surface.ts';
import { activeSite } from '../../interaction/site/surface.ts';
import { PX_PER_PAPER_MM } from '../../render/primitives.ts';
import { shownView } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import type { ScreenOptions } from '../../session/screen.ts';
import { saveTrace } from '../../session/screen-stored.ts';
import { activeSheet } from '../sheet/sheet-surface.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useCursor } from '../use-session.ts';
import { BarMenu } from './BarMenu.tsx';
import {
  comboLabel,
  hideSelectedLayers,
  invertLayers,
  lastIsLayerChange,
  layerTarget,
} from './layer-actions.ts';
import { slovo } from '../../session/sada-okna.ts';

export function setScreen(s: Session, patch: Partial<ScreenOptions>) {
  s.screen = { ...s.screen, ...patch };
  if (patch.trace) saveTrace(s.screen.trace);
  s.changed();
}

/** Plocha s vlastním výřezem v aktivním okně: výkres, situace nebo řez; null = půdorys. */
const ownSurface = (s: Session) => activeSheet(s) ?? activeSite(s) ?? activeSection(s);

/** Výřez, který spodní lišta přibližuje: patří aktivnímu oknu (R1222-2). */
const viewportOf = (s: Session) => ownSurface(s)?.viewport ?? s.viewport;

/** Měřítko aktivního okna; výkres je papír 1 : 1. */
const scaleOf = (s: Session) => (activeSheet(s) ? 1 : (activeSection(s)?.space.sec ?? shownView(s)).scale);

function zoomAll(s: Session, onlySelection: boolean) {
  const own = ownSurface(s);
  if (own) own.zoomTo(onlySelection);
  else zoomTo(s, onlySelection);
  s.changed();
}

/** Přiblížení v % (100 % = skutečná velikost papíru v měřítku okna). */
const percent = (s: Session) => (viewportOf(s).s * scaleOf(s)) / PX_PER_PAPER_MM;

function zoomBy(s: Session, k: number) {
  const v = viewportOf(s);
  v.zoomAt({ x: v.width / 2, y: v.height / 2 }, k);
  s.changed();
}

export function ZoomGroup({ s }: { s: Session }) {
  // Procento přiblížení se mění kolečkem myši (oznámení „kurzor“, revize 58-1).
  useCursor(s);
  const sections = [
    {
      items: [
        { label: 'Vše (Home)', testid: 'zoom-all', onPick: () => zoomAll(s, false) },
        { label: 'Výběr (Z)', testid: 'zoom-selection', onPick: () => zoomAll(s, true) },
        { label: 'Oknem', testid: 'tool-zoomwin', onPick: () => s.setTool('zoomwin') },
        { label: '100 %', testid: 'zoom-100', onPick: () => zoomBy(s, 1 / percent(s)) },
      ],
    },
  ];
  return (
    <div class="tool-group">
      <IconButton icon="zoom-out" label="Oddálit" onClick={() => zoomBy(s, 1 / 1.25)} />
      <IconButton icon="zoom-in" label="Přiblížit" onClick={() => zoomBy(s, 1.25)} />
      <BarMenu
        label={`${Math.round(percent(s) * 100)} %`}
        title="Přiblížení"
        testid="zoom-menu"
        sections={sections}
      />
    </div>
  );
}

export function LayerGroup({ s }: { s: Session }) {
  const d = s.model.display;
  const v = shownView(s);
  // Kombinaci má jen půdorys: v řezu a ve 3D by volba změnila skrytý půdorys.
  const { view, plan } = layerTarget(s);
  const used = view.layerCombinationId;
  const combos = [
    {
      label: slovo('podle stylu', 'podle sady'),
      checked: !used,
      disabled: !plan,
      onPick: () => s.run('view.setLayerCombination', { viewId: v.id, combinationId: null }),
    },
    ...Object.values(d.layerCombinations).map((c) => ({
      label: c.name,
      checked: used === c.id,
      disabled: !plan,
      onPick: () => s.run('view.setLayerCombination', { viewId: v.id, combinationId: c.id }),
    })),
  ];
  const quick = [
    { label: 'Přepnout zobrazené / skryté', testid: 'layers-invert', onPick: () => invertLayers(s) },
    {
      label: 'Skrýt vrstvy označených',
      testid: 'layers-hide-selected',
      onPick: () => hideSelectedLayers(s, false),
    },
    {
      label: 'Skrýt ostatní vrstvy',
      testid: 'layers-hide-others',
      onPick: () => hideSelectedLayers(s, true),
    },
    { label: 'Zpět změnu vrstev', disabled: !lastIsLayerChange(s), onPick: () => s.undo() },
  ];
  return (
    <div class="tool-group">
      <BarMenu
        icon="layers"
        label={comboLabel(s)}
        title="Kombinace vrstev"
        testid="combo-menu"
        sections={[{ items: combos }]}
      />
      <BarMenu
        label=""
        icon="isolate"
        title="Rychlé volby vrstev"
        testid="layers-quick"
        sections={[{ items: quick }]}
      />
    </div>
  );
}
