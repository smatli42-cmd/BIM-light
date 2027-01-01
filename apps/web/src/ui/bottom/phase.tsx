// Fáze (filtr rekonstrukce) a Konstrukční zobrazení (koncepce rozhraní, část 2 G, položky 9 a 12).
// Filtr rekonstrukce je nastavení pohledu (jako v Arditu / Archicadu), platí vedle grafických přepisů;
// v liště i v Nastavení pohledu je totéž nastavení (příkaz view.setPhaseFilter). Konstrukční zobrazení
// nastaví položky „Skladba v řezu“ stěn, desek a střech místně v pohledu nebo řezu aktivního okna (NZ4).
import {
  layerScopeItems,
  PHASE_ALL,
  phaseFilterOf,
  viewLayerScope,
  type GraphicView,
  type Id,
  type LayerScope,
  type Model,
  type View,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { drawnView, setLocalItems } from '../../session/local-items.ts';
import { BarMenu } from './BarMenu.tsx';
import { active3d, is3DFocused } from '../../view3d/state.ts';
import { shownView, windowSection } from '../../session/section-windows.ts';
import { slovo } from '../../session/sada-okna.ts';

/** Předvolby fází projektu: id a krátký název (bez „Fáze – “), první písmeno velké. */
export function phaseFilters(model: Model): { id: Id; label: string }[] {
  return Object.values(model.display.overrideCombinations)
    .filter((c) => c.phase)
    .map((c) => {
      const t = c.name.replace(/^Fáze – /, '');
      return { id: c.id, label: t.charAt(0).toUpperCase() + t.slice(1) };
    });
}

export const phaseLabel = (model: Model, view: View): string =>
  phaseFilters(model).find((f) => f.id === phaseFilterOf(model.display, view))?.label ?? 'Vše';

/**
 * Účinná fáze pohledu (i výchozí fáze stylu, SP1) a volba fáze: volba shodná se stylem vrátí pohled „podle
 * stylu“ (null), „Vše“ (null) proti stylu s fází zapíše `PHASE_ALL`.
 */
export function phaseChoice(model: Model, view: GraphicView, set: (f: Id | null) => void) {
  const fromStyle = model.display.styles[view.styleId]?.phaseFilterId ?? null;
  return {
    current: phaseFilterOf(model.display, view),
    fromStyle,
    pick: (id: Id | null) => set(id === fromStyle ? null : (id ?? PHASE_ALL)),
  };
}

/** Pohled aktivního okna a příkaz, který mu nastaví fázi (3D, řez, jinak půdorys). */
export function phaseTarget(s: Session): { view: GraphicView; set: (f: Id | null) => void; what: string } {
  if (is3DFocused(s)) {
    const v = active3d(s);
    return {
      view: v,
      what: '3D okna',
      set: (filterId) => s.run('view3d.setPhaseFilter', { viewId: v.id, filterId }),
    };
  }
  const sec = windowSection(s, s.active);
  if (sec)
    return {
      view: sec,
      what: 'řezu',
      set: (phaseFilterId) => s.run('section.update', { sectionId: sec.id, phaseFilterId }),
    };
  const v = shownView(s);
  return {
    view: v,
    what: 'okna',
    set: (filterId) => s.run('view.setPhaseFilter', { viewId: v.id, filterId }),
  };
}

/**
 * Fáze aktivního okna (hlášení uživatele 2026-11-27: přepnutí v liště při aktivním 3D okně / řezu měnilo
 * půdorys). Lišta patří aktivnímu oknu: 3D, řez (Revit: každý pohled má svou fázi), jinak půdorys. Ukazuje
 * účinnou fázi – i výchozí fázi stylu (SP1, `phaseChoice`).
 */
export function PhaseMenu({ s }: { s: Session }) {
  const t = phaseTarget(s);
  const { current, fromStyle, pick } = phaseChoice(s.model, t.view, t.set);
  const items = [
    ...phaseFilters(s.model).map((f) => ({
      label: f.label,
      checked: f.id === current,
      testid: `phase-${f.label}`,
      onPick: () => pick(f.id),
    })),
    { label: 'Vše', checked: current === null, testid: 'phase-Vše', onPick: () => pick(null) },
  ];
  const label = phaseFilters(s.model).find((f) => f.id === current)?.label;
  return (
    <BarMenu
      icon="phase"
      label={label ?? 'Fáze'}
      title={`Filtr rekonstrukce (fáze) ${t.what}${fromStyle ? slovo(' · výchozí ze stylu', ' · výchozí ze sady') : ''}`}
      testid="phase-menu"
      sections={[{ items }]}
    />
  );
}

const STRUCTURES: [LayerScope, string][] = [
  ['all', 'Celá skladba'],
  ['no-finish', 'Bez povrchů'],
  ['core', 'Jen jádro'],
  ['bearing-core', 'Jen jádro nosných'],
];

export function StructureMenu({ s }: { s: Session }) {
  const view = drawnView(s);
  const cur = viewLayerScope(s.model.display, view);
  const items = STRUCTURES.map(([v, label]) => ({
    label,
    checked: v === cur,
    testid: `structure-${v}`,
    // Už platící hodnota nic nezapíše (jinak prázdný krok Zpět).
    onPick: () => v !== cur && setLocalItems(s, layerScopeItems(s.model.display, view, v)),
  }));
  return (
    <BarMenu
      icon="structure"
      label={STRUCTURES.find((x) => x[0] === cur)?.[1] ?? 'Různé'}
      title="Konstrukční zobrazení tohoto pohledu nebo řezu (jen kresba, model beze změny)"
      testid="structure-menu"
      sections={[{ items }]}
    />
  );
}
