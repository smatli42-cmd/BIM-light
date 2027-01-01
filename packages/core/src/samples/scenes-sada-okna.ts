// Sada okna v liště (rozhodnutí uživatele 2027-01-01, koncepce rozhraní 4): pracovní okno ve Studii a uložené pohledy
// v jiné sadě, s jinými Vrstvami a s ručně skrytým prvkem. Jen příkazy.
import { layerForCategory } from '../view/effective.ts';
import { ABOVE_CUT_SCENE } from './scenes-cara-nad-rezem.ts';
import type { Sample } from './types.ts';

export const WINDOW_SET_SCENE: Sample = {
  key: 'sada-okna',
  title: 'Sada v liště podle okna, na které se díváte',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Pracovní okno 1.NP je ve Studii, v Obsah › Pohledy jsou tři pohledy v Projektu. Zkus: klikni na „Projekt“ – ' +
    'nahoře je Sada Projekt (dřív Studie); vyber nahoře Studii – změní se jen tento pohled, Zpět ho vrátí. ' +
    '„Projekt, jiné vrstvy“ má v liště hvězdičku a v info boxu › Úpravy pohledu řádek Kombinace vrstev Bez trámů s ↺. ' +
    '„Projekt, skrytá zeď“: Sada ▾ nabízí Odkrýt ručně skryté (1) – neskrývá je sada. Dole v nabídce je ' +
    'Pracovní okno v sadě… . Řez, výkres obkladu a 3D ukazují také svou sadu.',
  build(c) {
    ABOVE_CUT_SCENE.build(c);
    const styles = Object.values(c.model.display.styles);
    const projekt = styles.find((s) => s.name === 'Projekt');
    const studie = styles.find((s) => s.name === 'Studie');
    if (!projekt || !studie) return;
    c.run('view.setStyle', { viewId: c.viewId, styleId: studie.id });
    const [roomId] = c.run('room.create', {
      storeyId: c.storeyId,
      point: { x: 6000, y: 1500 },
      name: 'Obývací pokoj',
    });
    const view = (name: string) =>
      c.run('view.create', { storeyId: c.storeyId, styleId: projekt.id, name, scale: 50 })[0] as string;
    view('Projekt');
    const layers = view('Projekt, jiné vrstvy');
    const beams = layerForCategory(c.model.display, 'beam');
    if (beams) c.run('view.setLayerState', { viewId: layers, layerId: beams.id, mode: 'hidden' });
    c.run('layerCombination.create', { name: 'Bez trámů', viewId: layers });
    const hidden = view('Projekt, skrytá zeď');
    const wall = Object.values(c.model.elements).find((e) => e.category === 'wall');
    if (wall) c.run('view.hideElements', { viewId: hidden, elementIds: [wall.id] });
    c.run('section.create', {
      kind: 'section',
      name: 'Řez v Projektu',
      start: { x: -1500, y: 3000 },
      end: { x: 9500, y: 3000 },
      styleId: projekt.id,
    });
    c.run('roomElevation.create', { roomId, styleId: projekt.id });
  },
};
