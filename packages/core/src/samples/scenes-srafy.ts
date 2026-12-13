// Testovací scéna šraf jako vrstvy (etapa H1c, pokyn uživatele 13. 12.): dům s povrchovými šrafami
// (terasa z prken, obklad, tašky) a šrafami řezu ve stylu Projekt; povrchové šrafy jsou v půdorysu šedé
// a kombinace „Bez šraf“ skryje obě.
import { POVRCHOVE_SRAFY_SCENE } from './scenes-povrchove-srafy.ts';
import type { Sample, SampleContext } from './types.ts';

const layerByKey = (c: SampleContext, key: string) =>
  Object.values(c.model.display.layers).find((l) => l.key === key)?.id;

function hatchesSetup(c: SampleContext): void {
  const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
  if (project) c.run('view.setStyle', { viewId: c.viewId, styleId: project.id });
  const surface = layerByKey(c, 'hatches.surface');
  const all = layerByKey(c, 'hatches');
  if (surface) c.run('view.setLayerState', { viewId: c.viewId, layerId: surface, mode: 'halftone' });
  if (!all) return;
  const [id] = c.run('layerCombination.create', { name: 'Bez šraf' });
  if (id) c.run('layerCombination.setStates', { combinationId: id, states: { [all]: { mode: 'hidden' } } });
}

export const SRAFY_VRSTVY_SCENE: Sample = {
  key: 'srafy',
  title: 'Šrafy jako vrstva – šrafy řezu a povrchové šrafy zvlášť (H1c)',
  kind: 'scena',
  date: '2026-12-13',
  description:
    'Dům s terasou z prken, dřevěným a cihelným obkladem a taškami; půdorys ve stylu Projekt. Ve Vrstvách je ' +
    'kořen Šrafy › Šrafy řezu a Povrchové šrafy: povrchové jsou v tomto pohledu šedé (modrá tečka), klik na ' +
    'oko nabídne Normální / Šedá / Skrytá. Šrafy řezu Skrytá = stěny jen s obrysem a výplní. Kombinace ' +
    '„Bez šraf“ pod stromem skryje obě. Nastavení zobrazení › skupina Šrafy: vypni šrafy ve stylu (všechny ' +
    'pohledy stylu) nebo v „Tento pohled“; vyber stěnu › info box › Zobrazení › Šrafa ukáže proč.',
  build(c) {
    POVRCHOVE_SRAFY_SCENE.build(c);
    hatchesSetup(c);
  },
};
