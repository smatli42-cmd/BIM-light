// Skupiny spodní lišty (koncepce rozhraní, část 2 G): zoom, vrstvy (trasování: trace.tsx, přichytávání: SnapMenu.tsx).
import { zoomTo } from '../../interaction/keyboard.ts';
import { PX_PER_PAPER_MM } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import type { ScreenOptions } from '../../session/screen.ts';
import { saveTrace } from '../../session/screen-stored.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useCursor } from '../use-session.ts';
import { BarMenu } from './BarMenu.tsx';
import { comboLabel, hideSelectedLayers, invertLayers, lastIsLayerChange } from './layer-actions.ts';

export function setScreen(s: Session, patch: Partial<ScreenOptions>) {
  s.screen = { ...s.screen, ...patch };
  if (patch.trace) saveTrace(s.screen.trace);
  s.changed();
}

/** Přiblížení v % (100 % = skutečná velikost papíru v měřítku okna). */
const percent = (s: Session) => (s.viewport.s * s.view.scale) / PX_PER_PAPER_MM;

function zoomBy(s: Session, k: number) {
  s.viewport.zoomAt({ x: s.viewport.width / 2, y: s.viewport.height / 2 }, k);
  s.changed();
}

export function ZoomGroup({ s }: { s: Session }) {
  // Procento přiblížení se mění kolečkem myši (oznámení „kurzor“, revize 58-1).
  useCursor(s);
  const sections = [
    {
      items: [
        { label: 'Vše (Home)', testid: 'zoom-all', onPick: () => (zoomTo(s, false), s.changed()) },
        { label: 'Výběr (Z)', testid: 'zoom-selection', onPick: () => (zoomTo(s, true), s.changed()) },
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
  const combos = [
    {
      label: 'podle stylu',
      checked: !s.view.layerCombinationId,
      onPick: () => s.run('view.setLayerCombination', { viewId: s.view.id, combinationId: null }),
    },
    ...Object.values(d.layerCombinations).map((c) => ({
      label: c.name,
      checked: s.view.layerCombinationId === c.id,
      onPick: () => s.run('view.setLayerCombination', { viewId: s.view.id, combinationId: c.id }),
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
