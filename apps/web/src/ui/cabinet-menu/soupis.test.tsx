// Soupis funkcí nábytku (docs/maketa-menu-nabytku.md, oddíl 2) proti skutečnému panelu: každý řádek, který dnes panel,
// vlastnosti, paleta nebo nabídka Další umí, má v novém panelu tlačítko nebo pole. Co dnes v editoru není, smí
// čekat na svou etapu (`etapa`). Nový řádek soupisu bez záznamu test shodí.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MenuTab } from '../../session/cabinet-menu.ts';
import type { NewPage, NewTab } from '../../session/new-furniture-pieces.ts';
import { menuRig, newRig, type Picked } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { NewPanel } = await import('./new/NewPanel.tsx');

interface Place {
  readonly kus?: 'stul';
  /** Přehled „Nový kus nábytku“ vedle půdorysu: záložka nebo stránka, která id ukáže. */
  readonly novy?: { readonly tab?: NewTab; readonly page?: NewPage };
  readonly sel?: Picked;
  readonly tab?: MenuTab;
  readonly page?: string;
  /** Kliky, po kterých se pole objeví. */
  readonly po?: readonly string[];
  readonly ids: readonly string[];
}
type Entry = Place | readonly Place[] | { readonly etapa: number } | 'mimo';

const fn = (page: string, ...ids: string[]): Place => ({ page, ids: ids.map((i) => `cm-fn-${i}`) });
const of = (sel: Picked, ...ids: string[]): Place => ({ sel, ids: ids.map((i) => `cm-fn-${i}`) });
const page = (p: string, ...ids: string[]): Place => ({ page: p, ids });
const set = (p: string | null, ...ids: string[]): Place => ({ tab: 'nastavit', ...(p && { page: p }), ids });
const props = (sel: Picked, ...ids: string[]): Place => ({ sel, tab: 'nastavit', ids });
const stul = (p: Place): Place => ({ ...p, kus: 'stul' });
const po = (kliky: readonly string[], p: Place): Place => ({ ...p, po: kliky });
const novy = (tab: NewTab, ...ids: string[]): Place => ({
  novy: { tab },
  ids: ids.map((i) => `cm-new-${i}`),
});
const novyPage = (p: NewPage, ...ids: string[]): Place => ({
  novy: { page: p },
  ids: ids.map((i) => `cm-new-${i}`),
});
const etapa = (n: number) => ({ etapa: n });

const VZORY = ['ca_hladke', 'ca_lem', 'ca_svisle', 'ca_vodorovne', 'ca_ctverce', 'ca_kosoctverce'];
const DESKA = ['name', 'role', 'orientation', 'x', 'y', 'z', 'length', 'width', 'thickness', 'material'];

const MAPA: Readonly<Record<string, Entry>> = {
  // Vznik kusu
  'Skříň na míru, prázdný korpus': novy('skrine', 'd_prazdny'),
  'Šablony skříní (šatní, dvířka, komoda, podkrovní, regál, kuchyňské, pod dřez)': [
    page(
      'sablony',
      ...['doors', 'wardrobe', 'attic', 'kitchen-base', 'kitchen-sink', 'chest', 'open-back'].map(
        (k) => `cm-template-${k}`,
      ),
    ),
    novy(
      'skrine',
      ...['d_satni', 'd_dvirka', 'd_vestavna', 'd_komoda', 'd_podkrovi', 'd_regal'],
      ...['d_kuchS', 'd_drez', 'd_kuchH'],
    ),
  ],
  'Stoly: pracovní, jídelní, kulatý, konferenční': novy('stoly', 'd_stul', 'd_stulJ', 'd_stulK', 'd_stolek'),
  Lavice: novy('sezeni', 'd_lavice'),
  'Židle a křesla': [
    novy('sezeni', 'd_zidle'),
    novyPage('zidle', 'item-chair', 'item-armchair', 'item-sofa', 'item-cornerSofa'),
  ],
  'Ostatní předměty': [novy('sestavy', 'd_predmety'), novyPage('predmety', 'item-bed', 'item-washbasin')],
  'Pult se zvýšenou deskou (`cabinet.addLedge`)': novy('sezeni', 'd_pult'),
  'Volná deska na podpěrách (`cabinet.createTop`)': novy('sezeni', 'd_deska'),
  'Police na konzolích, plovoucí, šatní deska': novy('sezeni', 'd_policeK', 'd_policeP', 'd_satniD'),
  'Sestava, šatní stěna': etapa(6),
  'Moje atypy: vložit': [page('sablony', 'cm-atyps'), novyPage('atypy', 'library')],
  'Moje atypy: uložit': [page('sablony', 'cm-save'), set('ulozit', 'cm-save-atyp', 'cab-save-type-ok')],
  'Správa knihovny, složky, přenos mezi projekty': page('aidily', 'cm-ai-library'),
  // Vnitřek
  'Příčka, pevná police': [fn('vnitrek', 'pricka', 'policeP'), of('prihradka', 'pricka', 'policeP')],
  'Příčka pod polici (jen část výšky)': [fn('vnitrek', 'kratka'), of('police', 'kratka')],
  'Víc stejných příček nebo polic naráz': po(
    ['cm-fn-vice'],
    page('vnitrek', 'cm-several-plus', 'cm-dir-rows'),
  ),
  'Srovnat na stejné': [fn('vnitrek', 'srovnat'), props('prihradka', 'cm-equal')],
  'Sloučit přihrádky': [fn('vnitrek', 'sloucit'), props('prihradka', 'cm-join')],
  'Světlá míra přihrádky': props('prihradka', 'cm-clear-w', 'cm-clear-h', 'cm-even-w'),
  'Nastavitelná police': [
    fn('vnitrek', 'policeN'),
    of('prihradka', 'policeN'),
    props('prihradka', 'cm-shelves'),
  ],
  'Výsuvná police (`pullOuts`)': [fn('vnitrek', 'policeV'), of('prihradka', 'policeV')],
  'Police v části šířky': [
    fn('vnitrek', 'policeCast'),
    of('prihradka', 'policeCast'),
    of('pricka', 'policeCast'),
  ],
  'Rozpětí polic, tabulka pro hlídání průhybu (`setShelfSpans`)': etapa(5),
  '**Deska k příčce vlevo, vpravo, na obě strany**': of('pricka', 'policeL', 'policePr', 'policeObe'),
  'Deska k libovolné ploše': fn('desky', 'deskaPl'),
  'Šatní tyč pevná, výsuvná': [fn('vnitrek', 'tyc', 'tycV'), of('prihradka', 'tyc', 'tycV')],
  'Dvě tyče nad sebou': [fn('vnitrek', 'tyc2'), of('tyc', 'tyc2')],
  'Tyč: profil se skutečným řezem, vlastní profil': props('tyc', 'rail-profile', 'rail-profile-edit'),
  'Tyč: výška, druh, délka výsuvu': props('tyc', 'rail-kind', 'rail-z', 'rail-floor'),
  'Zdvojená příčka': [of('pricka', 'zdvojit'), fn('desky', 'zdvojit')],
  'Mezera zdvojení': po(
    ['cm-tab-pridat', 'cm-fn-zdvojit', 'cm-tab-nastavit'],
    props('pricka', 'board-double-gap'),
  ),
  // Čela, vzhled, úchytky
  'Pant vlevo, vpravo, pár, otevřená, výplň': page(
    'cela',
    ...['left', 'right', 'doors', 'none', 'filler'].map((k) => `cp-front-${k}`),
  ),
  'Zásuvky stejné a jejich počet': [
    page('cela', 'cp-front-drawers'),
    po(['cp-front-drawers'], page('cela', 'cp-drawers')),
  ],
  'Zásuvky různých výšek (`drawerHeights`)': etapa(5),
  'Výklop nahoru, sklopná dvířka': etapa(7),
  'Rozdělit jen dvířka': [page('cela', 'cm-split-rows', 'cm-split-cols'), of('celo', 'jenDv')],
  'Čelo nezávislé na přihrádkách, sloučit čela': page('cela', 'fronts-independent'),
  'Posuvné dveře: křídla, montáž, koleje, výplň': [
    page('cela', 'cm-sliding'),
    po(['cp-sliding-sliding'], page('posuvne', 'cp-sliding-leaves', 'cp-sliding-tracks')),
  ],
  'Usazení naložené, polonaložené, vložené': page(
    'vzhled',
    'cp-overlay-full',
    'cp-overlay-half',
    'cp-overlay-inset',
  ),
  'Styl čela, míry stylu, sklo, lamely': page(
    'vzhled',
    ...['none', 'tpl:ramove-dub', 'tpl:ramove-sklo', 'tpl:ramove-lamely', 'more'].map((k) => `cp-style-${k}`),
  ),
  'Vlastní styl: nový, smazat': etapa(5),
  'Styl a úchytka jen jednoho čela': props('celo', 'cm-group-vzhled', 'cm-group-uchytky'),
  'Úchytka: druh, vlastní z AI': page(
    'uchytky',
    ...['none', 'bar', 'knob', 'edge', 'push'].map((k) => `cp-handle-${k}`),
  ),
  'Úchytka: kde na čele': page('uchytky', 'handle-orient', 'handle-place-at', 'handle-side', 'handle-edge'),
  'Rozteč madla': page('uchytky', 'cm-handle-length'),
  // Desky a tvary
  'Libovolný dílec ve skříni': [
    fn('desky', 'volna'),
    props('pricka', 'cabinet-board-role', 'cabinet-board-orientation'),
  ],
  'Rozdělit desku': [fn('desky', 'rozdelit'), of('pricka', 'rozdelit')],
  'Otvor, výřez, výřez pro sifon': [
    fn('desky', 'vyrez'),
    of('bok', 'vyrez'),
    props('police', 'board-cutout-add', 'board-siphon'),
  ],
  'Výřez podle tvaru předmětu': [fn('desky', 'vyrezT'), props('police', 'cutout-shape-pick')],
  'Vlastní obrys v Editoru 2D': [fn('desky', 'obrys'), of('bok', 'obrys')],
  'Profil hrany po stranách': [fn('desky', 'hrana'), props('bok', 'edge-profile-0', 'edge-profile-3')],
  'Ohýbaná deska, ohyb jen části hrany (`fromAt/toAt`)': [fn('desky', 'ohyb'), page('ohyby', 'bent-add')],
  'Latě a lamely': [fn('desky', 'lamely'), page('ohyby', 'slats-add')],
  'Trojúhelníková podpěra (`addBoard triangle`)': etapa(3),
  'Profil po dráze': [fn('desky', 'listaD'), page('profil', 'profile-part-add')],
  'Profil kolem korpusu': [page('listy', 'cm-profile'), page('sokl', 'cm-profile')],
  'Rozměry, poloha, název, role, natočení, dekor, hrana': props(
    'pricka',
    'tb-palette',
    ...DESKA.map((k) => `cabinet-board-${k}`),
  ),
  'Zámek ruční úpravy': [props('pricka', 'cm-lock'), set(null, 'cm-set-zamky')],
  'Smazat, obnovit smazané': [
    { sel: 'pricka', ids: ['cm-delete'] },
    po(['cm-delete', 'cm-tab-nastavit', 'cm-set-zamky'], { sel: 'bok', ids: ['cm-restore'] }),
  ],
  // Čalounění a doplňky
  'Šest vzorů, vlastní vzor z AI': [fn('calouneni', ...VZORY), { sel: 'bok', ids: ['cm-group-calouneni'] }],
  '**Čalouněný panel s vlastní mírou na libovolnou desku a stranu**': [
    fn('calouneni', 'calPanel'),
    po(
      ['cm-fn-calPanel'],
      page(
        'calouneni',
        'cm-hold-piece',
        'cm-panel-width',
        'cm-panel-corner',
        'cm-panel-fabric',
        'cm-vzor-ca_lem',
      ),
    ),
    props('panel', 'cm-hold-board', 'cm-hold-side', 'cm-item-width', 'cm-item-pattern', 'cm-item-fabric'),
  ],
  'Panel: přichycení, míry od hran, otočení, souměrně podle osy': props(
    'panel',
    ...['left', 'right', 'top', 'bottom', 'angle', 'turn', 'twin'].map((k) => `cm-item-${k}`),
  ),
  'Panel: řada a mřížka s mezerou, vyplnit desku': props(
    'panel',
    ...['cols', 'rows', 'gap', 'fill'].map((k) => `cm-item-${k}`),
  ),
  'Panel: přesunout na jinou desku nebo jiný kus': props('panel', 'cm-item-move', 'cm-hold-piece'),
  'Panel na stěnu místnosti': fn('calouneni', 'panelZed'),
  'Jiný tvar panelu od AI': po(['cm-fn-calPanel'], page('calouneni', 'cm-panel-ai')),
  'Sedák a opěrák mezi skříně, šířka z mezery': [
    fn('calouneni', 'sedakMezi', 'operakMezi'),
    props('mezi', 'cm-item-width', 'cm-item-fit', 'cm-item-level', 'cm-item-board', 'cm-item-cols'),
  ],
  'Pěna, pole, rozteč, odsazení, potah, strana desky': po(['cm-group-calouneni', 'cm-fn-ca_hladke'], {
    sel: 'bok',
    ids: ['fitting-U-side', 'fitting-U-thickness', 'fitting-U-cols', 'fitting-U-inset-top'],
  }),
  'Konzole L, ohýbaná, vlastní z AI, skryté trny': [
    fn('kovani', 'konzole', 'trny'),
    of('police', 'konzole', 'trny'),
  ],
  'Háčky, věšáková lišta, zrcadlo, polička na čelo': [
    fn('kovani', 'hacky', 'vesLista', 'zrcadlo', 'policka'),
    of('celo', 'hacky', 'vesLista', 'zrcadlo'),
  ],
  'Totéž na bok a příčku': etapa(3),
  'Kolečka a nožky pod dno (`addFitting caster / foot`)': etapa(3),
  'LED pásek': etapa(7),
  'Elektrická zásuvka v boku': fn('kovani', 'zasBok'),
  'Vlastní nebo knihovní předmět přímo v editoru skříně a stolu': [
    fn('kovani', 'predmet'),
    page('predmety', 'cm-predmet-printer'),
    stul(fn('doplnky', 'predmet')),
  ],
  'Průchodka, blok zásuvek, zásuvka pod desku, žlab': stul(
    fn('doplnky', 'pruchodka', 'blokZas', 'zasPod', 'zlab'),
  ),
  // Sokl, lišty, šikmina, nastavení
  'Bez soklu, ustoupený, lícující, nožky s lištou, viditelné nožky': page(
    'sokl',
    ...['none', 'recessed', 'flush', 'legs'].map((k) => `cp-plinth-${k}`),
  ),
  'Nožky: počet, řada, od čela, zad a boku, zadní, zapuštění': po(
    ['cp-plinth-legs'],
    page('sokl', 'cp-leg-more'),
  ),
  'Klipy krycí lišty': etapa(5),
  'Nohy a podnož z AI pro skříň, lavici a sestavu': etapa(7),
  'Lišty vlevo, vpravo, nahoře, dotáhnout': page(
    'listy',
    ...['cp-filler-left', 'cp-filler-right', 'cp-filler-top', 'cp-fillers-fit'],
  ),
  'Šikmina podle střechy, ruční, zaklopení': page(
    'listy',
    ...['cabinet-slope-cover', 'cabinet-slope-lock', 'cabinet-slope-offset'],
  ),
  'Šířka, výška, hloubka': [
    set(null, 'cm-width', 'cm-height', 'cm-depth'),
    stul(set(null, 'table-width', 'table-depth', 'table-height')),
  ],
  'Materiály, tloušťky, hrany, obarvit klikáním': [
    set('materialy', 'cp-mat-carcass', 'cp-mat-door', 'cp-mat-more'),
    props('bok', 'tb-paint-target'),
  ],
  'Označení, název, natočení, výška nad podlahou': set(
    'poloha',
    'cp-mark',
    'cp-name',
    'cp-angle',
    'cp-elevation',
  ),
  'Kóta, zamknout míru, obnovit kóty': set('vykres', 'cm-fn-kota', 'cm-dim-lock', 'cm-dims-reset'),
  'Kóty po dílcích v pohledu (`setViewChains`)': etapa(5),
  'Výkres samotné skříně': etapa(5),
  'Legenda dílců, otevřít ve 3D': set('vykres', 'cm-legend', 'cm-3d', 'cm-3d-open'),
  'Seznam dílců, kování, spotřebiče': set('vypisy', 'cm-parts', 'cm-list-fittings', 'cm-list-appliances'),
  'Změnit slovy (AI)': [set(null, 'cm-words'), po(['cm-words'], set(null, 'cp-ask'))],
  'Zoom, okna pohledů, přichytávání, zobrazení': 'mimo',
  // Stůl
  'Deska obdélník, kruh': stul(fn('deskaSt', 'top_rect', 'top_round')),
  'Deska se zaoblenými rohy, vlastní obrys': stul(fn('deskaSt', 'top_zaob', 'top_vlastni')),
  'Rozměry a hrana': [stul(fn('deskaSt', 'hrana')), stul(page('deskaSt', 'table-width', 'table-depth'))],
  'Tloušťka desky': stul(page('deskaSt', 'table-thickness')),
  'Materiály, označení a poloha stolu': stul(set(null, 'cm-set-materialy', 'cm-set-poloha')),
  'Podnož: rám, čtyři nohy, centrální, X, lichoběžník, z AI': stul(
    fn('podnoz', 'pod_frame', 'pod_legs', 'pod_pedestal', 'pod_x', 'pod_lich'),
  ),
  'Profil (3 druhy) a počet podnoží': [
    stul(fn('podnoz', 'pr_4040', 'pr_6030', 'pr_80')),
    stul(po(['cm-fn-pod_x'], page('podnoz', 'table-base-count'))),
  ],
  'Jiný profil podnože': stul(page('podProfil', 'cm-profile-edit', 'cm-profile-new', 'cm-profile-flat-40x8')),
  'Odsazení podnože od konců a od boků': stul(page('podnoz', 'table-inset', 'table-inset-side')),
  // Díly z AI
  'Knihovna vlastních tvarů s obrázky': page('aidily', 'cm-ai-library'),
  'Ruční umístění dílu na libovolnou desku a stranu': [
    page('aidily', 'cm-dil-handleBar'),
    props('dil', 'cm-hold-board', 'cm-hold-side', 'cm-item-move'),
  ],
  'Míry, poloha od hran, otočení, zrcadlení': props(
    'dil',
    ...['left', 'top', 'angle', 'turn', 'mirror', 'swap'].map((k) => `cm-item-${k}`),
  ),
  'Počet s roztečí, souměrně podle osy': props('dil', 'cm-item-rows', 'cm-item-pitch', 'cm-item-twin'),
  'Vymodelovat slovy a skicou': [
    page('aidily', 'cm-ai-new'),
    page('novyDil', 'cm-ai-text', 'cm-ai-use-ozdoba', 'cm-ai-width', 'cm-ai-copy', 'cm-ai-brief'),
  ],
  'Úprava tvaru po částech': 'mimo',
  // Sestava, pracovní deska, vestavby
  'Přidat kus, skříň z půdorysu, připojit sestavu': etapa(6),
  'Seznam kusů, pořadí, vyjmout, upravit vnitřek': etapa(6),
  'Krycí deska, sokl, bok, záda, lišta, sedák, opěrák, vlastní deska': etapa(6),
  'Společný díl: od kusu do kusu, přesah, tloušťka, konce soklu': etapa(6),
  'Pracovní deska, přesahy, výřezy': etapa(6),
  'Rohy pracovní desky': etapa(6),
  'Pracovní deska na jediné skříňce': etapa(6),
  'Materiál společného dílu': etapa(6),
  'Spoj na pokos, na tupo, v řadě': etapa(6),
  'Trouba, mikrovlnka, kompaktní, ohřev, kávovar, myčka, lednice': fn(
    'vestavby',
    ...['trouba', 'mikro', 'kompakt', 'ohrev', 'kavovar', 'mycka', 'lednice'],
  ),
  'Čelo na spotřebič': fn('vestavby', 'integr'),
  'Varná deska, dřez, umyvadlo': etapa(6),
  'Digestoř (`appliance.placeHood`)': etapa(6),
  'Název, výkres atypu, výpisy, uložit, rozpustit': etapa(6),
};

/** Řádky tabulek „Funkce | Dnes | V novém panelu | E“ oddílu 2. */
function rows() {
  const doc = readFileSync(new URL('../../../../../docs/maketa-menu-nabytku.md', import.meta.url), 'utf8');
  const part = doc.slice(doc.indexOf('## 2. Soupis funkcí'), doc.indexOf('## 3.'));
  return part.split('\n').flatMap((line) => {
    const cells = line.split('|').map((x) => x.trim());
    return cells.length === 6 && cells[1] !== 'Funkce' && !cells[1]?.startsWith('---')
      ? [{ name: cells[1] as string, today: cells[2] as string, stage: cells[4] as string }]
      : [];
  });
}
const T = 'maketa-menu-nabytku 2 soupis';
/** Umí to dnes panel, vlastnosti, paleta nebo nabídka Další? */
const inEditor = (today: string) => /(^|[,;]\s*)[PVID](?=$|[\s,;])/.test(today);

describe(T, () => {
  it(`${T}: každý řádek dokumentu má v testu záznam a naopak`, () => {
    const names = rows().map((r) => r.name);
    expect(names.length).toBeGreaterThan(90);
    expect(Object.keys(MAPA).sort()).toEqual([...names].sort());
  });

  it(`${T}: čísla čekajících etap souhlasí s dokumentem`, () => {
    const wrong = rows().filter((r) => {
      const e = MAPA[r.name];
      return typeof e === 'object' && 'etapa' in e && e.etapa !== Number.parseInt(r.stage);
    });
    expect(wrong.map((r) => `${r.name}: ${r.stage}`)).toEqual([]);
  });

  it(`${T}: co dnes editor umí, nesmí čekat na další etapu`, () => {
    const waiting = rows().filter((r) => {
      const e = MAPA[r.name];
      return typeof e === 'object' && 'etapa' in e && inEditor(r.today);
    });
    expect(waiting.map((r) => r.name)).toEqual([]);
  });

  it.each(
    Object.entries(MAPA).filter(
      (e): e is [string, Place | readonly Place[]] => e[1] !== 'mimo' && !('etapa' in e[1]),
    ),
  )(`${T}: %s má v panelu tlačítko nebo pole`, (_, entry) => {
    for (const p of Array.isArray(entry) ? (entry as readonly Place[]) : [entry as Place]) {
      if (p.novy) {
        expect(newRig(NewPanel, p.novy)).toEqual(expect.arrayContaining([...p.ids]));
        continue;
      }
      const rig = menuRig(MenuPanel, p.kus);
      rig.show(p.sel ?? 'nic', p.tab ?? 'pridat', p.page ?? null);
      for (const id of p.po ?? []) rig.click(id);
      // Id nově vloženého kování se v testid nahradí písmenem U.
      const now = rig.ids().map((id) => id.replace(/^fitting-(?!add)[^-]+(?=-)/, 'fitting-U'));
      expect(now).toEqual(expect.arrayContaining([...p.ids]));
    }
  });
});
