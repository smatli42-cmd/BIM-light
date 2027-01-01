// Spodní lišta – vzhled okna (koncepce rozhraní, část 2 G): skutečná tloušťka čar, průchozí materiál,
// izolovat popisy, karty prvků, Odhalit, pozastavit skupiny, pera a barvy (v nabídce „Zobrazení ⋯“)
// a grafické přepisy.
// Podrobnost (hrubá / střední / jemná) v liště není – nastavuje se jinde (pokyn uživatele 2026-11-26).
import { mergeMaterialItems, styleOfView, viewMergesMaterials } from '@bim-light/core';
import { shownView } from '../../session/section-windows.ts';
import { layerTarget } from './layer-actions.ts';
import type { Session } from '../../session/session.ts';
import { BarMenu } from './BarMenu.tsx';
import { setScreen } from './groups.tsx';
import { groupUi, toggleSuspend } from '../../session/groups.ts';
import { drawnView, setLocalItems } from '../../session/local-items.ts';
import { openDisplaySettings } from '../display-settings/state.ts';
import type { MoreToggle } from './MoreMenu.tsx';
import { slovo } from '../../session/sada-okna.ts';

/** Přepínače vzhledu okna pro nabídku „Zobrazení ⋯“ (dřív ikony v liště; připomínka uživatele 2026-11-30). */
export function lookToggles(s: Session, openPens: () => void): MoreToggle[] {
  const sc = s.screen;
  const view = drawnView(s);
  const merged = viewMergesMaterials(s.model.display, view);
  const toggle = (k: 'trueWeight' | 'isolate' | 'infoCards' | 'reveal') => setScreen(s, { [k]: !sc[k] });
  return [
    {
      icon: 'line-weight',
      label: 'Skutečná tloušťka čar (vyp. = vlasové)',
      testid: 'weight-toggle',
      pressed: sc.trueWeight,
      onPick: () => toggle('trueWeight'),
    },
    {
      icon: 'merge-material',
      label: 'Průchozí materiál',
      testid: 'merge-toggle',
      description: 'Stejný materiál sousedních prvků bez dělicí čáry – místně v tomto pohledu nebo řezu',
      pressed: merged,
      onPick: () => setLocalItems(s, mergeMaterialItems(s.model.display, view, !merged)),
    },
    {
      icon: 'isolate',
      label: 'Izolovat popisy',
      testid: 'isolate-toggle',
      pressed: sc.isolate,
      onPick: () => toggle('isolate'),
    },
    {
      icon: 'card',
      label: 'Karty prvků po podržení myši',
      testid: 'cards-toggle',
      pressed: sc.infoCards,
      onPick: () => toggle('infoCards'),
    },
    {
      icon: 'reveal',
      label: 'Odhalit skryté prvky',
      testid: 'reveal-toggle',
      pressed: sc.reveal,
      onPick: () => toggle('reveal'),
    },
    {
      icon: 'groups-off',
      label: 'Pozastavit skupiny',
      shortcut: 'Alt+G',
      description: 'Klik vybere jednotlivý prvek skupiny (skupiny-rozbor 18).',
      testid: 'groups-suspend',
      pressed: groupUi(s).suspended,
      onPick: () => toggleSuspend(s),
    },
    {
      icon: 'overrides',
      label: 'Nastavení zobrazení…',
      description: slovo(
        'Významy čar a položky kresby ve stylech a v tomto pohledu',
        'Významy čar a položky kresby v sadách a v tomto pohledu',
      ),
      testid: 'display-settings-open',
      onPick: () => openDisplaySettings(s),
    },
    { icon: 'pen', label: 'Pera a barvy…', testid: 'pens-open', onPick: openPens },
  ];
}

export function OverridesMenu({ s }: { s: Session }) {
  const d = s.model.display;
  // Grafické přepisy má jen půdorys: v řezu a ve 3D by volba změnila skrytý půdorys.
  const { view, plan } = layerTarget(s);
  const cur = view.local.overrideCombinationId ?? styleOfView(d, view).overrideCombinationId;
  const items = Object.values(d.overrideCombinations)
    .filter((c) => !c.phase)
    .map((c) => ({
      label: c.name,
      checked: c.id === cur,
      disabled: !plan,
      onPick: () => s.run('view.setOverrideCombination', { viewId: shownView(s).id, combinationId: c.id }),
    }));
  return (
    <BarMenu
      icon="overrides"
      label={d.overrideCombinations[cur]?.name ?? '–'}
      title="Grafické přepisy"
      testid="overrides-menu"
      sections={[{ items }]}
    />
  );
}
