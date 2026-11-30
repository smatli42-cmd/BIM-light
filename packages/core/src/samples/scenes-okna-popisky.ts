// Testovací scéna – popisky oken (O01) a dveří (šířka / výška) a zateplení přetažené přes rám (pokyn
// uživatele 2026-11-30, vzor uživatele). Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';
import { rect } from './scene-helpers.ts';

export const WINDOWS_TAGS_SCENE: Sample = {
  key: 'okna-popisky',
  title: 'Okna a dveře – popisky O01, popiska dveří, zateplení přes rám',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Zateplený dům 10 × 7 m (zdivo 300 + EPS 150) s okny a vnitřní příčkou s dveřmi, styl Projekt. U oken ' +
    'kroužek s označením O01, O02… (podle pořadí přidání) a odkazová čára do okna; O03 má popisku posunutou. ' +
    'U dveří čára středem otvoru, nad ní šířka dveří 800, pod ní výška otvoru 1970. Zateplení se u oken ' +
    'přetahuje přes rám o 30 mm (okno vlevo dole osazené u líce zdiva, ostatní uprostřed – izolace v ostění ' +
    'až k rámu); okno vpravo má přetažení 0. Zkus: klikni na kroužek a táhni ho; v info boxu okna přepiš ' +
    'označení (duplicitní se odmítne), Přečíslovat okna, Zateplení přes rám; panel Vrstvy → Okna a dveře: ' +
    'popisky oken / dveří hromadně vypnout. Přidej &3d – izolace přes rám i ve 3D.',
  build(c) {
    const ids = rect(c, 'Obvodová zateplená 465', 10000, 7000);
    const near = (x: number, y: number) =>
      [...ids].sort((a, b) => {
        const d = (id: string) => {
          const w = c.model.elements[id];
          if (!w || w.category !== 'wall') return Infinity;
          return Math.hypot((w.path.start.x + w.path.end.x) / 2 - x, (w.path.start.y + w.path.end.y) / 2 - y);
        };
        return d(a) - d(b);
      })[0] as string;
    const put = (template: string, x: number, y: number) =>
      c.run('window.place', { wallId: near(x, y), template, center: vec(x, y) });
    const [first, typeId] = put('okno-1k', 2000, 0);
    put('okno-2k', 5000, 0);
    const [third] = put('okno-1k', 2000, 7000);
    const [right] = put('okno-2k', 10000, 3500);
    put('dvere-vchodove', 6000, 7000);
    // Vnitřní příčka s dveřmi.
    const wall = c.line(vec(7500, 0), vec(7500, 7000), { typeId: c.type('Příčka 125') });
    c.run('window.place', { wallId: wall, template: 'dvere-1k', center: vec(7500, 4500) });
    c.run('window.place', { wallId: wall, template: 'dvere-1k', center: vec(7500, 1800) });
    // Jeden typ okna osazený u vnějšího líce zdiva (izolace přes rám bez pásu v ostění).
    const t2 = Object.values(c.model.windowTypes).find((t) => t.kind === 'window' && t.id !== typeId);
    if (t2) c.run('windowType.update', { typeId: t2.id, placement: { ref: 'core', offset: 0 } });
    if (third) c.run('opening.setTagOffset', { openingIds: [third], offset: { x: 900, y: 600 } });
    if (right) c.run('opening.setInsulationOverlap', { openingIds: [right], overlap: 0 });
    void first;
    const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    if (project) c.run('view.setStyle', { viewId: c.viewId, styleId: project.id });
  },
};
