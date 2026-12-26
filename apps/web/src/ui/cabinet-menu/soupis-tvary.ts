// Řádky soupisu funkcí (docs/maketa-menu-nabytku.md, oddíl 2) pro čela, vzhled, úchytky, tvary, sokl, lišty, tyč a výkres:
// kde je v panelu najdeš. Čte je soupis.test.tsx.
import { asm } from './assembly/soupis-rows.ts';
import { fn, of, page, po, props, set, type Entry } from './soupis-mista.ts';

const many = (pre: string, ...ids: string[]) => ids.map((i) => `${pre}${i}`);

export const CELA: Readonly<Record<string, Entry>> = {
  'Pant vlevo, vpravo, pár, otevřená, výplň': [fn('cela', 'dvL', 'dvP', 'dvPar', 'otevrena', 'vypln')],
  'Zásuvky stejné a jejich počet': [
    fn('cela', 'zasuvky'),
    { sel: 'zasuvky', page: 'cela', ids: ['cm-drawers', 'cm-drawers-plus'] },
  ],
  'Zásuvky různých výšek (`drawerHeights`)': [
    fn('cela', 'zasNest'),
    { sel: 'zasuvky', page: 'cela', ids: ['cm-drawer-1', 'cm-drawer-3', 'cm-drawer-sum'] },
  ],
  'Rozdělit jen dvířka': [
    { sel: 'celo', page: 'cela', ids: ['cm-split-rows', 'cm-split-cols'] },
    of('celo', 'jenDv'),
  ],
  'Čelo nezávislé na přihrádkách, sloučit čela': [
    fn('cela', 'nezavis'),
    po(['cm-fn-nezavis'], page('cela', 'cm-front-merge')),
  ],
  'Posuvné dveře: křídla, montáž, koleje, výplň': [
    fn('cela', 'posuvne'),
    po(['cm-sliding-on'], page('posuvne', ...many('cm-sliding-', 'leaves', 'tracks', 'overlap', 'off'))),
    po(['cm-sliding-on'], page('posuvne', ...many('cm-sliding-', 'gap', 'setback'))),
    po(['cm-sliding-on'], page('posuvne', ...many('cm-sliding-', 'top-w', 'top-h', 'bottom-w', 'bottom-h'))),
    fn('posuvne', 'posMezi', 'posRam', 'posPred', 'posMala', 'posMalaPred', 'posDeska', 'posZrc', 'posSklo'),
  ],
  'Usazení naložené, polonaložené, vložené': [
    fn('vzhled', 'pantN', 'pantP', 'pantV'),
    asm('vzhled', 'pantN', 'pantP', 'pantV'),
  ],
  'Styl čela, míry stylu, sklo, lamely': [
    fn('vzhled', 'st_hladke', 'st_ramova', 'st_cep', 'st_sklo', 'st_lamely', 'st_celosklo'),
    asm('vzhled', 'st_hladke', 'st_ramova', 'st_cep', 'st_sklo', 'st_lamely', 'st_celosklo'),
    po(['cm-fn-st_ramova'], page('vzhled', 'cm-style-stile', 'cm-style-rail')),
    po(['cm-fn-st_sklo'], page('vzhled', 'cm-style-glass')),
    po(['cm-fn-st_lamely'], page('vzhled', 'cm-style-slat', 'cm-style-pitch')),
  ],
  'Vlastní styl: nový, smazat': [
    page('vzhled', 'cm-style-new'),
    po(['cm-fn-st_ramova', 'cm-style-new'], page('vzhled', 'cm-style-delete')),
  ],
  'Styl a úchytka jen jednoho čela': [
    { sel: 'celo', page: 'vzhled', ids: ['cm-scope-picked', 'cm-scope-all'] },
    { sel: 'celo', page: 'uchytky', ids: ['cm-scope-picked', 'cm-scope-all'] },
    { sestava: 'kus', page: 'vzhled', ids: ['cm-scope-picked', 'cm-scope-assembly'] },
  ],
  'Úchytka: druh, vlastní z AI': [
    fn('uchytky', 'uch_madlo', 'uch_knoflik', 'uch_lista', 'uch_tlacny', 'uch_bez'),
    page('uchytky', 'cm-handle-ai'),
    asm('uchytky', 'uch_madlo', 'uch_knoflik', 'uch_lista', 'uch_tlacny', 'uch_bez'),
  ],
  'Úchytka: kde na čele': [
    { sel: 'celo', ...fn('uchytky', 'uchSvis', 'uchNah', 'uchStr', 'uchDol') },
    { sel: 'celo', page: 'uchytky', ids: ['cm-handle-height-top', 'cm-handle-side'] },
    asm('uchytky', 'uchSvis', 'uchNah', 'uchStr', 'uchDol'),
  ],
  'Rozteč madla': { sel: 'celo', page: 'uchytky', ids: ['cm-handle-length', 'cm-handle-length-160'] },
};

export const TVARY: Readonly<Record<string, Entry>> = {
  'Rozpětí polic, tabulka pro hlídání průhybu (`setShelfSpans`)': [
    set('materialy', 'cm-set-rozpeti'),
    set('rozpeti', 'cm-span-dtd-18', 'cm-span-solid-20'),
  ],
  'Tyč: profil se skutečným řezem, vlastní profil': props(
    'tyc',
    ...many('cm-rail-', 'oval', 'round-25', 'tube-25', 'rhs-30x15', 'own'),
  ),
  'Tyč: výška, druh, délka výsuvu': [
    props('tyc', 'cm-fn-tyc', 'cm-fn-tycV', 'cm-rail-z', 'cm-rail-floor'),
    po(['cm-fn-tycV'], props('tyc', 'cm-rail-length')),
  ],
  'Ohýbaná deska, ohyb jen části hrany (`fromAt/toAt`)': [
    fn('desky', 'ohyb'),
    page('ohyby', 'cm-edge-0', 'cm-bent-start', 'cm-bent-end', 'cm-bent-add'),
    po(['cm-bent-add'], page('ohyby', 'cm-bent-z', 'cm-bent-height', 'cm-bent-thickness', 'cm-bent-layers')),
  ],
  'Latě a lamely': [
    fn('desky', 'lamely'),
    po(['cm-slats-add'], page('lamely', 'cm-slats-value', 'cm-slats-from', 'cm-slats-backing')),
  ],
  'Profil po dráze': [
    fn('desky', 'listaD'),
    po(['cm-part-add'], page('profil', 'cm-part-plane', 'cm-part-roll')),
  ],
  'Profil kolem korpusu': [
    fn('sokl', 'soklProf'),
    fn('listy', 'listaK'),
    page('listy', 'cm-profile'),
    po(['cm-fn-listaK'], page('listy', 'cm-around-left', 'cm-around-front', 'cm-around-z')),
  ],
  'Bez soklu, ustoupený, lícující, nožky s lištou, viditelné nožky': fn(
    'sokl',
    ...['sokl0', 'soklZ', 'soklP', 'soklN', 'nozky'],
  ),
  'Nožky: počet, řada, od čela, zad a boku, zadní, zapuštění': [
    po(
      ['cm-fn-soklN'],
      page(
        'sokl',
        ...many('cm-leg-', 'count', 'series', 'front', 'rear', 'side', 'back'),
        'cm-plinth-setback',
      ),
    ),
    po(['cm-fn-nozky'], page('sokl', ...many('cm-under-', 'height', 'front', 'rear', 'side', 'count-6'))),
  ],
  'Klipy krycí lišty': po(['cm-fn-soklN'], page('sokl', 'cm-leg-clips')),
  'Lišty vlevo, vpravo, nahoře, dotáhnout': [
    fn('listy', 'listaL', 'listaP', 'listaN', 'listyV'),
    page('listy', 'cm-filler-left', 'cm-filler-right', 'cm-filler-top'),
  ],
  'Šikmina podle střechy, ruční, zaklopení': [
    fn('listy', 'sikmina', 'sikRuc', 'zaklop'),
    po(['cm-fn-sikRuc'], page('listy', 'cm-slope-low-back', 'cm-slope-angle', 'cm-slope-height')),
  ],
  'Materiály, tloušťky, hrany, obarvit klikáním': set(
    'materialy',
    ...many('cm-mat-', 'carcass', 'door', 'plinth'),
    ...many('cm-thick-', 'carcass', 'door', 'back'),
    ...['cm-edge-carcass', 'cm-edge-door', 'cp-mat-more', 'cm-paint', 'cm-paint-ltd-oak'],
  ),
};
