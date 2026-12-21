// Ukázka menu skupiny (maketa varianta A, docs/maketa-menu-skupiny.md) a S1 sestavy (navrh-skupina-sestava):
// scéna deska-spoje – kuchyň do L s pokosem (PD1) a poloostrov do T (PD2) s Volnou deskou. Poloostrov je
// sestava (převod group.toAssembly – Seskupit nad nábytkem dělá sestavu), kuchyň do L (zdi + skříně) je skupina.
// Na skupině se zkouší karta Úprava skupiny a seznam Prvky skupiny, na sestavě Upravit v editoru, seznam
// Členové sestavy a „‹ Sestava“, na desce PD1 pět sekcí a značky spojů. Data vymyšlená.
import type { Id } from '../ids/index.ts';
import { WORKTOP_JUNCTIONS_SCENE } from './scenes-deska-spoje.ts';
import type { Sample } from './types.ts';

export const GROUP_MENU_SCENE: Sample = {
  key: 'menu-skupiny',
  title: 'Menu skupiny, sestava a pracovní deska (?flags=menu-skupiny,sestava-seskupit)',
  kind: 'scena',
  date: '2026-12-21',
  description:
    'Klikni na poloostrov vpravo: je to sestava – nahoře Upravit v editoru (editor sestavy), pod ním ' +
    'Členové sestavy; klik na řádek vybere kus, „‹ Sestava …“ nebo Esc vrátí výběr na sestavu. Klikni na ' +
    'kuchyň do L: skupina zdí a skříní se seznamem Prvky skupiny, Upravit skupinu otevře kartu Úprava skupiny v liště ' +
    '(okolí šedé). Vyber pracovní desku PD1: pět sekcí a ve výkresu značka spoje – klik nabídne pokos, na ' +
    'tupo nebo bez spoje. Vyber skříňky K9 a Ctrl+G: vznikne sestava, ne skupina.',
  build: (c) => {
    WORKTOP_JUNCTIONS_SCENE.build(c);
    const peninsula = Object.values(c.model.groups)[0];
    if (!peninsula) throw new Error('Scéna menu-skupiny: chybí skupina poloostrova');
    c.run('group.toAssembly', { groupId: peninsula.id });
    const inAssembly = new Set(Object.values(c.model.furnitureAssemblies).flatMap((a) => a.memberIds));
    const kitchen = Object.values(c.model.cabinets)
      .filter((k) => !inAssembly.has(k.id) && k.mark !== 'K9')
      .map((k) => k.id);
    const walls = Object.values(c.model.elements)
      .filter((e) => e.category === 'wall')
      .map((e) => e.id as Id);
    c.run('group.create', { memberIds: [...walls, ...kitchen], name: 'Kuchyň do L' });
  },
};
