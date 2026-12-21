// Ukázka menu skupiny (maketa varianta A, docs/maketa-menu-skupiny.md): scéna deska-spoje – kuchyň do L s
// pokosem (PD1) a poloostrov do T (PD2) ve skupině s Volnou deskou. Na ní se zkouší karta Úprava skupiny,
// seznam Prvky skupiny, odkaz zpět na skupinu, pět sekcí desky a značky spojů. Data vymyšlená.
import { WORKTOP_JUNCTIONS_SCENE } from './scenes-deska-spoje.ts';
import type { Sample } from './types.ts';

export const GROUP_MENU_SCENE: Sample = {
  key: 'menu-skupiny',
  title: 'Menu skupiny a pracovní desky (?flags=menu-skupiny)',
  kind: 'scena',
  date: '2026-12-21',
  description:
    'Klikni na poloostrov vpravo: info box ukáže skupinu a seznam Prvky skupiny – klik na řádek vybere ' +
    'prvek (jako Tab). Nahoře „‹ Skupina …“ nebo Esc vrátí výběr na skupinu. Dvojklik nebo Upravit skupinu ' +
    'otevře kartu Úprava skupiny v liště příkazů (Přidat, Odebrat, Zrušit, Hotovo); okolí je šedé. Vyber ' +
    'pracovní desku PD1: pět sekcí a ve výkresu značka spoje – klik nabídne pokos, na tupo nebo bez spoje.',
  build: (c) => WORKTOP_JUNCTIONS_SCENE.build(c),
};
