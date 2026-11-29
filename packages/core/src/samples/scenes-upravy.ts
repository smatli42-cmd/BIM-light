// Testovací scéna k nástrojům Prodloužit a Oříznout (zadání uživatele 2026-11-29; pravidla-interakce:
// Prodloužit a oříznout). Příčky před obvodovou stěnou, dlouhá stěna s přesahem a úsekem mezi dvěma
// zdmi, oblouková stěna a dva trámy – všechno připravené k jednomu kliknutí.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const EXTEND_TRIM: Sample = {
  key: 'prodlouzit-oriznout',
  title: 'Prodloužit a Oříznout',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Zkus Prodloužit (Shift+E, ikona v liště úprav vedle Do rohu): najeď na příčku vlevo u jejího pravého ' +
    'konce – ukáže se, kam dojde; klik ji prodlouží k líci obvodové stěny a napojí v T. Totéž oblouková stěna ' +
    'vpravo (prodlouží se po kružnici) a horní trám k příčnému trámu. Oříznout (Shift+T): klik na přesah dlouhé ' +
    'stěny za obvodovou stěnou ho odstraní, klik mezi dvě krátké zdi vyřízne úsek (stěna se rozdělí). Klikání ' +
    'pokračuje, Shift přepne Prodloužit ↔ Oříznout, Esc končí, Ctrl+Z vrátí. Klik do míst, kde nic není, ' +
    'vysvětlí proč.',
  build(c) {
    const t = { typeId: c.type('Zdivo 300') };
    const p = { typeId: c.type('Příčka 125') };
    c.line(vec(8000, -1000), vec(8000, 6000), t);
    c.line(vec(0, 4500), vec(5000, 4500), p);
    c.line(vec(0, 3000), vec(4000, 3000), p);
    c.line(vec(2000, -2000), vec(2000, 1500), t);
    c.line(vec(4000, -2000), vec(4000, 1500), t);
    c.line(vec(0, 0), vec(9500, 0), t);
    c.line(vec(14500, -500), vec(14500, 2500), t);
    c.run('wall.create', {
      storeyId: c.storeyId,
      ...t,
      path: { kind: 'arc', start: vec(11000, 0), end: vec(13000, 2000), bulge: -Math.tan(Math.PI / 8) },
    });
    const beam = (start: object, end: object) =>
      c.run('beam.create', { storeyId: c.storeyId, role: 'purlin', start, end });
    beam({ x: 0, y: 8000, z: 2500 }, { x: 3000, y: 8000, z: 2500 });
    beam({ x: 6000, y: 6500, z: 2500 }, { x: 6000, y: 9500, z: 2500 });
  },
};

/** Oprava 2026-11-29: Oříznout přesah stěny za napojením T dá roh L (hlášení uživatele). */
export const TRIM_CORNER: Sample = {
  key: 'oriznout-roh',
  title: 'Oříznout přesah u T → roh',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Oříznout (Shift+T): najeď na horní přesah svislé stěny vlevo – náhled ukáže roh; klik přesah odstraní ' +
    'a z T vznikne čistý roh L (obě stěny napojené koncem). Totéž vpravo s přesahem vodorovné stěny za ' +
    'svislou a uprostřed: klik mezi dvě příčky dole vyřízne úsek a vzniknou dva rohy.',
  build(c) {
    const t = { typeId: c.type('Zdivo 300') };
    const extend = (id: string | undefined) => c.run('element.extend', { elementId: id, end: 'end' });
    c.line(vec(4000, -3000), vec(4000, 2000), t);
    extend(c.line(vec(0, 0), vec(2000, 0), t));
    c.line(vec(7000, 0), vec(12000, 0), t);
    extend(c.line(vec(9000, -3000), vec(9000, -1500), t));
    c.line(vec(0, -5000), vec(8000, -5000), t);
    extend(c.line(vec(2500, -8000), vec(2500, -6500), t));
    extend(c.line(vec(5500, -8000), vec(5500, -6500), t));
  },
};
