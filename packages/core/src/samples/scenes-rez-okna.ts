// Testovací scéna – okna a dveře v řezu (katalog okna-dveře 20, 2026-12-07): řezy napříč okny a dveřmi
// (rám, křídlo, sklo, parapety, překlad, ostění za rovinou), tři podrobnosti přepínačem. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

const style = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Stěna obdélníku se středem nejblíž bodu. */
function wallNear(c: SampleContext, ids: readonly string[], x: number, y: number): string {
  const d = (id: string) => {
    const w = c.model.elements[id];
    if (!w || w.category !== 'wall') return Infinity;
    return Math.hypot((w.path.start.x + w.path.end.x) / 2 - x, (w.path.start.y + w.path.end.y) / 2 - y);
  };
  return [...ids].sort((a, b) => d(a) - d(b))[0] as string;
}

export const SECTION_WINDOWS_SCENE: Sample = {
  key: 'rez-okno-dvere',
  title: 'Okna a dveře v řezu',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Dům 8 × 6 m ve stylu Projekt. Řez A jde dvoukřídlým oknem a balkonovými dveřmi, Řez B oknem s nadsvětlíkem ' +
    'a francouzským oknem se zábradlím, Řez C vnitřními dveřmi v příčce. V řezu je rám a příčky perem řezu, ' +
    'křídlo a sklo tence, parapety s okapničkou, nad otvorem překlad se šrafou betonu a za rovinou líc ostění ' +
    'a vzdálený bok rámu. Zkus: přepni podrobnost stylu (hrubá = jen obdélník rámu s osou skla, jemná = zasklení jako ' +
    'balík), vyber okno a v info boxu Typ › Překlad (řez) změň výšku, materiál nebo překlad vypni; vypni ' +
    'Parapety v Nastavení zobrazení › Okna › Parapety.',
  build(c) {
    c.run('view.setStyle', { viewId: c.viewId, styleId: style(c, 'Projekt') });
    const ids = rect(c, 'Obvodová zateplená 465', 8000, 6000);
    const south = wallNear(c, ids, 4000, 0);
    const north = wallNear(c, ids, 4000, 6000);
    const put = (wallId: string, template: string, x: number, y: number) =>
      c.run('window.place', { wallId, template, center: vec(x, y) });
    put(south, 'okno-2k', 2000, 0);
    const [, high] = put(south, 'okno-3d', 5800, 0);
    put(north, 'dvere-balkonove', 2000, 6000);
    put(north, 'okno-francouzske', 5800, 6000);
    // Vyšší překlad u okna s nadsvětlíkem (typ O2) – vidět v Řezu B.
    if (high) c.run('windowType.update', { typeId: high, lintel: { height: 300 } });
    const inner = c.line(vec(4000, 0), vec(4000, 6000), { typeId: c.type('Příčka 125') });
    put(inner, 'dvere-1k', 4000, 3000);
    const projekt = style(c, 'Projekt');
    const [a] = c.run('section.create', { start: vec(2000, -2500), end: vec(2000, 8500), styleId: projekt });
    c.run('section.create', { start: vec(5800, -2500), end: vec(5800, 8500), styleId: projekt });
    c.run('section.create', { start: vec(-2500, 3000), end: vec(10500, 3000), styleId: projekt });
    if (a) c.run('levelDim.openings', { sectionId: a });
  },
};
