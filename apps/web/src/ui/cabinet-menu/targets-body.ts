// Cíle Soklu a noh, Lišt a šikminy a tvarů po dráze: klik na obrázek spodek nebo lištu hned změní, modrý rámeček ukáže, co
// skříň má. Míry jsou pod dlaždicemi na téže stránce.
import {
  fillerGap,
  FILLER_SIDES,
  LEG_HEIGHT,
  slopeFromRoof,
  slopeOf,
  undersideOf,
  type Cabinet,
  type PlinthStyle,
} from '@bim-light/core';
import { menuOf, openMenuPage } from '../../session/cabinet-menu.ts';
import { fitFillers } from '../cabinet/CabinetFillers.tsx';
import type { PageId } from './catalog.ts';
import { addAround, aroundOf, pickPart } from './groups/profile-around.tsx';
import type { Ctx, Target, Targets } from './targets.ts';

const page = (id: PageId): Target => ({ run: ({ s, c }) => openMenuPage(s, c, id, 'pridat') });
/** Z palety nebo nabídky otevře i stránku s mírami; na ní samé zůstane, kde je. */
const show = ({ s, c }: Ctx, id: PageId) => {
  if (menuOf(c).page !== id) openMenuPage(s, c, id, 'pridat');
};

const DEFAULT_PLINTH = 80;
const styleOf = (c: Cabinet): PlinthStyle | 'none' | null =>
  undersideOf(c) ? null : c.corpus?.plinth ? (c.corpus.plinthStyle ?? 'recessed') : 'none';

/** Spodek skříně: sokl místo koleček a nožek pod dnem, vše jeden krok Zpět. */
const plinth = (v: PlinthStyle | 'none'): Target => ({
  can: ({ c }) => !!c.corpus,
  on: ({ c }) => styleOf(c) === v,
  run: (x) => {
    const { s, c } = x;
    const k = c.corpus;
    if (!k) return;
    const mark = s.editor.mark();
    if (undersideOf(c)) s.run('cabinet.setUnderside', { cabinetId: c.id, kind: 'none' });
    const height = k.plinth > 0 ? k.plinth : v === 'legs' ? LEG_HEIGHT : DEFAULT_PLINTH;
    const r = s.run('cabinet.setCorpus', {
      cabinetId: c.id,
      ...(v === 'none' ? { plinth: 0 } : { plinth: height, plinthStyle: v }),
    });
    if (!r.ok) return s.editor.rollback(mark);
    s.editor.squash(mark, 'Spodek skříně');
    s.changed();
    show(x, 'sokl');
  },
});

/** Profil kolem korpusu u podlahy (sokl) a nahoře (římsa); druhé kliknutí vlastní profil jen vybere. */
const around = (at: 'sokl' | 'listy'): Target => ({
  can: ({ c }) => !!c.corpus,
  on: ({ c }) => aroundOf(c).some((p) => (at === 'sokl' ? isLow(c, p) : !isLow(c, p))),
  run: (x) => {
    const { c } = x;
    const have = aroundOf(c).find((p) => (at === 'sokl' ? isLow(c, p) : !isLow(c, p)));
    if (have) return pickPart(x, have.id);
    const z = at === 'sokl' ? 0 : Math.max(0, (c.corpus?.height ?? 0) - 100);
    if (addAround(x, z, at === 'sokl' ? 'profilovaný sokl' : 'římsa')) show(x, at);
  },
});
/** Leží profil ve spodní polovině skříně? */
const isLow = (c: Cabinet, p: { path: readonly { z: number }[] }) =>
  (p.path[0]?.z ?? 0) < (c.corpus?.height ?? 0) / 2;

const FILLER = 50;
const SIDE_NAMES = { left: 'vlevo', right: 'vpravo', top: 'nahoře' } as const;

/** Vloží lištu podle skutečné mezery k sousedovi, stěně nebo stropu (do 300 mm); bez souseda 50 mm. */
function addFiller({ s, c }: Ctx, side: 'left' | 'right' | 'top') {
  const gap = fillerGap(s.model, c, side);
  if (gap === 0)
    return s.toast(`Dolištování ${SIDE_NAMES[side]}: skříň tam stojí bez mezery, lišta není potřeba.`);
  const p = { cabinetId: c.id };
  const r = gap
    ? s.run('cabinet.fitFillers', { ...p, sides: [side] })
    : s.run('cabinet.setCorpus', { ...p, fillers: { [side]: FILLER } });
  if (r.ok)
    s.toast(
      gap
        ? `Dolištování ${SIDE_NAMES[side]}: ${gap} mm podle mezery.`
        : `Dolištování ${SIDE_NAMES[side]}: soused do 300 mm není, lišta má ${FILLER} mm.`,
    );
}

/** Lišta na straně: vloží ji podle mezery, podruhé ji odebere. */
const filler = (side: 'left' | 'right' | 'top'): Target => ({
  can: ({ c }) => !!c.corpus,
  on: ({ c }) => !!c.corpus?.fillers?.[side],
  run: (x) => {
    if (x.c.corpus?.fillers?.[side]) dropFiller(x, [side]);
    else addFiller(x, side);
    show(x, 'listy');
  },
  less: (x) => dropFiller(x, [side]),
});
/** Ubere jednu lištu: poslední ze stran, které ji mají. */
function dropFiller({ s, c }: Ctx, sides: readonly ('left' | 'right' | 'top')[]) {
  const side = sides.filter((k) => (c.corpus?.fillers?.[k] ?? 0) > 0).at(-1);
  if (!side) return s.toast('Dolištování: tady lišta není, není co ubrat.');
  s.run('cabinet.setCorpus', { cabinetId: c.id, fillers: { [side]: 0 } });
}

const slope = (on: (x: Ctx) => boolean, run: (x: Ctx) => void): Target => ({
  can: ({ c }) => !!c.corpus,
  on,
  run: (x) => {
    run(x);
    show(x, 'listy');
  },
});
const setSlope = ({ s, c }: Ctx, p: object) => s.run('cabinet.setSlope', { cabinetId: c.id, ...p });

/** Šikmina, kterou jde zaklopit: ruční, nebo ze střechy nad skříní. */
const hasSlope = ({ s, c }: Ctx) => !!slopeOf(c).manual || !!slopeFromRoof(s.model, c);

export const BODY_TARGETS: Targets = {
  ohyb: page('ohyby'),
  lamely: page('lamely'),
  listaD: page('profil'),
  sokl0: plinth('none'),
  soklZ: plinth('recessed'),
  soklP: plinth('flush'),
  soklN: plinth('legs'),
  soklProf: around('sokl'),
  listaK: around('listy'),
  listaL: filler('left'),
  listaP: filler('right'),
  listaN: filler('top'),
  listyV: {
    can: ({ c }) => !!c.corpus,
    run: (x) => {
      fitFillers(x.s, x.c);
      show(x, 'listy');
    },
    less: (x) => dropFiller(x, FILLER_SIDES),
    count: ({ c }) => FILLER_SIDES.filter((k) => (c.corpus?.fillers?.[k] ?? 0) > 0).length,
  },
  sikmina: slope(
    ({ s, c }) => !slopeOf(c).manual && !!slopeFromRoof(s.model, c),
    (x) => {
      if (slopeOf(x.c).manual) return void setSlope(x, { lock: false });
      if (!slopeFromRoof(x.s.model, x.c))
        x.s.toast('Nad skříní není šikmá střecha. Šikminu zadáte dlaždicí Ruční šikmina.');
    },
  ),
  sikRuc: slope(
    ({ c }) => !!slopeOf(c).manual,
    (x) => setSlope(x, { lock: !slopeOf(x.c).manual }),
  ),
  zaklop: slope(
    (x) => slopeOf(x.c).cover && hasSlope(x),
    (x) => {
      if (hasSlope(x)) return void setSlope(x, { cover: !slopeOf(x.c).cover });
      x.s.toast('Skříň zatím nemá šikminu. Zadejte ji dlaždicí Ruční šikmina.');
    },
  ),
};
