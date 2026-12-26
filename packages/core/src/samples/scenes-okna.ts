// Testovací scéna oken a dveří (etapa 4, katalog okna-dveře): všechny šablony ve stěnách jedné budovy,
// okno se zalomeným a se šikmým ostěním, francouzské okno se zábradlím, dveře v příčce. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

/** Okno / dveře ze šablony v bodě stěny; vrátí [id otvoru, id typu (když vznikl)]. */
const put = (c: SampleContext, wallId: string, template: string, x: number, y: number) =>
  c.run('window.place', { wallId, template, center: vec(x, y) });

/** Stěna obdélníku, jejíž střed je nejblíž bodu. */
function wallNear(c: SampleContext, ids: readonly string[], x: number, y: number): string {
  const d = (id: string) => {
    const w = c.model.elements[id];
    if (!w || w.category !== 'wall') return Infinity;
    const m = { x: (w.path.start.x + w.path.end.x) / 2, y: (w.path.start.y + w.path.end.y) / 2 };
    return Math.hypot(m.x - x, m.y - y);
  };
  return [...ids].sort((a, b) => d(a) - d(b))[0] as string;
}

export const WINDOWS_SCENE: Sample = {
  key: 'okna-dvere',
  title: 'Okna a dveře – šablony, členění, ostění, 3D',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Budova 12 × 8 m: dole okna (jednokřídlé, dvoukřídlé se sloupkem, se štulpem, trojdílné s nadsvětlíkem, ' +
    'pevné), vpravo francouzské okno se zábradlím a balkonové dveře, nahoře půlkruhové, kulaté a šikmé okno ' +
    'a HS portál, vlevo vchodové dveře; uvnitř příčka s dveřmi jednokřídlými, prosklenými, s nadsvětlíkem, ' +
    's bočním světlíkem, dvoukřídlými a posuvnými. Okno O1 má zalomené ostění u vnějšího líce (ozub do stěny), O2 má šikmé ' +
    'ostění uvnitř. Zkus: přepni podrobnost (hrubá / střední / jemná), přidej &3d, otevři pohledy kolem ' +
    'budovy (Obsah → Pohledy) – okna se kreslí s rámem a křídly. Výpis oken a výpis dveří jsou ve výkazech.',
  build(c) {
    const ids = rect(c, 'Obvodová zateplená 465', 12000, 8000);
    const [left, top, right, bottom] = [
      [0, 4000],
      [6000, 8000],
      [12000, 4000],
      [6000, 0],
    ].map(([x, y]) => wallNear(c, ids, x as number, y as number)) as [string, string, string, string];
    const [, t1] = put(c, bottom, 'okno-1k', 1200, 0);
    const [, t2] = put(c, bottom, 'okno-2k', 3500, 0);
    put(c, bottom, 'okno-stulp', 6000, 0);
    put(c, bottom, 'okno-3d', 8700, 0);
    put(c, bottom, 'okno-pevne', 11000, 0);
    c.run('windowType.update', {
      typeId: t1,
      placement: { ref: 'core', offset: 0 },
      reveals: { exterior: { kind: 'rebate', width: 60, depth: 80 } },
    });
    c.run('windowType.update', {
      typeId: t2,
      reveals: { interior: { kind: 'splay', width: 120, top: false } },
    });
    put(c, right, 'okno-francouzske', 12000, 2000);
    put(c, right, 'dvere-balkonove', 12000, 5500);
    put(c, top, 'okno-oblouk', 10500, 8000);
    put(c, top, 'okno-kulate', 8500, 8000);
    put(c, top, 'okno-sikme', 6500, 8000);
    put(c, top, 'hs-portal', 3000, 8000);
    put(c, left, 'dvere-vchodove', 0, 2000);
    const wall = c.line(vec(0, 4000), vec(12000, 4000), { typeId: c.type('Příčka 125') });
    ['dvere-1k', 'dvere-sklo', 'dvere-svetlik', 'dvere-bocni', 'dvere-2k', 'dvere-posuvne'].forEach((t, i) =>
      put(c, wall, t, 1300 + i * 1900, 4000),
    );
  },
};
