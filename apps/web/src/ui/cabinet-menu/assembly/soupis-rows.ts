// Řádky soupisu funkcí (docs/maketa-menu-nabytku.md, oddíl 2) pro sestavu, pracovní desku a vestavby: kde je v panelu
// najdeš. Čte je soupis.test.tsx.
import type { AsmPicked } from '../../../testing/asm-rig.tsx';

interface AsmPlace {
  /** Panel editoru sestavy s vybranou věcí; bez ní panel jedné skříňky. */
  readonly sestava?: AsmPicked;
  readonly tab?: 'pridat' | 'nastavit';
  readonly page?: string;
  readonly ids: readonly string[];
}

const fn = (page: string, ...ids: string[]): AsmPlace => ({ page, ids: ids.map((i) => `cm-fn-${i}`) });
/** Funkce na stránce editoru sestavy, nabídka vybrané věci a pole Nastavit. */
export const asm = (p: string, ...ids: string[]): AsmPlace => ({
  ...{ sestava: 'nic', page: p, ids: ids.map((i) => `cm-fn-${i}`) },
});
const asmTo = (sestava: AsmPicked, ...ids: string[]): AsmPlace => ({
  sestava,
  ids: ids.map((i) => `cm-fn-${i}`),
});
const asmSet = (sestava: AsmPicked, p: string | null, ...ids: string[]): AsmPlace => ({
  ...{ sestava, tab: 'nastavit', ids },
  ...(p && { page: p }),
});

export const SESTAVA: Readonly<Record<string, AsmPlace | readonly AsmPlace[]>> = {
  'Přidat kus, skříň z půdorysu, připojit sestavu': [
    asm('kusy', 'pridatKus', 'existS', 'sloucitS'),
    {
      sestava: 'nic',
      page: 'novaSkrinka',
      ids: ['asm-new-width', 'asm-new-side-left', 'asm-new-kitchen-base'],
    },
    { sestava: 'nic', page: 'zPudorysu', ids: ['asm-join-pick'] },
  ],
  'Seznam kusů, pořadí, vyjmout, upravit vnitřek': [
    { sestava: 'nic', page: 'kusy', ids: ['asm-row-A01.3', 'asm-row-A01.3-x'] },
    asmSet('kus', null, 'asm-move-left', 'asm-move-right', 'asm-piece-leave', 'asm-open-piece'),
  ],
  'Krycí deska, sokl, bok, záda, lišta, sedák, opěrák, vlastní deska': asm(
    'spolecne',
    ...['sKryci', 'sSokl', 'sBok', 'sZada', 'sLista', 'sedak', 'operak', 'vlastniS'],
    ...['sedakMezi', 'operakMezi'],
  ),
  'Společný díl: od kusu do kusu, přesah, tloušťka, konce soklu': [
    asmSet(
      'sokl',
      null,
      ...['from', 'to', 'start', 'end', 'row', 'thickness', 'overhang', 'height', 'name', 'length'].map(
        (k) => `shared-${k}`,
      ),
      ...['shared-returns-auto', 'shared-returns-own', 'shared-returns-around', 'shared-depth'],
    ),
    asmSet('sedak', null, 'shared-foam'),
  ],
  'Pracovní deska, přesahy, výřezy': [
    asm('pracdeska', 'pracDeska', 'presah', 'vyrez'),
    asmSet(
      'deska',
      null,
      ...['front', 'left', 'right', 'back'].map((k) => `worktop-overhang-${k}`),
      ...['worktop-thickness', 'worktop-height', 'worktop-material', 'worktop-mark', 'worktop-name'],
    ),
    asmSet('deska', 'vyrezy', 'cm-fn-vyrez', 'cutout-shape-pick'),
  ],
  'Rohy pracovní desky': [
    asm('pracdeska', 'deskaRoh'),
    asmSet('deska', 'rohy', 'top-corner-1', 'top-corner-4', 'top-radius'),
  ],
  'Pracovní deska na jediné skříňce': fn('vestavby', 'pracDeska'),
  'Materiál společného dílu': asmSet('sokl', null, 'shared-material'),
  'Spoj na pokos, na tupo, v řadě': [
    asm('pracdeska', 'spojP', 'spojT', 'spojR'),
    asmSet('deska', 'spoje', 'top-joint-add'),
  ],
  'Trouba, mikrovlnka, kompaktní, ohřev, kávovar, myčka, lednice': fn(
    'vestavby',
    ...['trouba', 'mikro', 'kompakt', 'ohrev', 'kavovar', 'mycka', 'lednice'],
  ),
  'Čelo na spotřebič': fn('vestavby', 'integr'),
  'Varná deska, dřez, umyvadlo': [
    fn('vestavby', 'varna', 'drez', 'umyvadlo'),
    asm('vestavby', 'varna', 'drez', 'umyvadlo'),
    asmSet('varna', null, 'cm-item-width', 'cm-item-left', 'cm-item-angle', 'cm-item-move'),
  ],
  'Digestoř (`appliance.placeHood`)': [fn('vestavby', 'digestor'), asmTo('deska', 'digestor')],
  'Název, výkres atypu, výpisy, uložit, rozpustit': [
    asmSet('nic', null, 'asm-size-width', 'asm-dissolve-panel', 'cm-words'),
    asmSet('nic', 'poloha', 'asm-name'),
    asmSet('nic', 'vykres', 'piece-drawing-create', 'cm-fn-kota', 'cm-legend'),
    asmSet('nic', 'vypisy', 'asm-list-parts', 'asm-list-fittings', 'asm-list-appliances'),
    asmSet('nic', 'ulozit', 'asm-save-library'),
  ],
};
