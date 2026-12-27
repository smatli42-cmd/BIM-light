// Soupis funkcí nábytku (docs/maketa-menu-nabytku.md, oddíl 2) proti skutečnému panelu: každý řádek, který dnes panel,
// vlastnosti, paleta nebo nabídka Další umí, má v novém panelu tlačítko nebo pole. Co dnes v editoru není, smí
// čekat na svou etapu (`etapa`). Nový řádek soupisu bez záznamu test shodí.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { asmRig } from '../../testing/asm-rig.tsx';
import { menuRig, newRig } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';
import {
  fn,
  novy,
  novyPage,
  of,
  page,
  po,
  props,
  set,
  stul,
  type Entry,
  type Place,
} from './soupis-mista.ts';
import { asm, SESTAVA } from './assembly/soupis-rows.ts';
import { CELA, TVARY } from './soupis-tvary.ts';

// Soupis platí pro celé menu, i pro skupiny za přepínačem.
vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: () => true,
}));
installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { NewPanel } = await import('./new/NewPanel.tsx');
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');

const VZORY = ['ca_hladke', 'ca_lem', 'ca_svisle', 'ca_vodorovne', 'ca_ctverce', 'ca_kosoctverce'];
const DESKA = ['x', 'y', 'z', 'length', 'width', 'thickness'];
/** Stránka Název, role, natočení uvnitř Nastavit desku. */
const ROLE = ['name', 'role', 'orientation', 'material'];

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
  'Sestava, šatní stěna': novy('sestavy', 'd_sestava', 'satniStena'),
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
  '**Deska k příčce vlevo, vpravo, na obě strany**': of('pricka', 'policeL', 'policePr', 'policeObe'),
  'Deska k libovolné ploše': fn('desky', 'deskaPl'),
  'Šatní tyč pevná, výsuvná': [fn('vnitrek', 'tyc', 'tycV'), of('prihradka', 'tyc', 'tycV')],
  'Dvě tyče nad sebou': [fn('vnitrek', 'tyc2'), of('tyc', 'tyc2')],
  'Zdvojená příčka': [of('pricka', 'zdvojit'), fn('desky', 'zdvojit')],
  'Mezera zdvojení': po(
    ['cm-tab-pridat', 'cm-fn-zdvojit', 'cm-tab-nastavit'],
    props('pricka', 'board-double-gap'),
  ),
  // Čela, vzhled, úchytky, tvary, sokl a lišty
  ...CELA,
  ...TVARY,
  'Výklop nahoru, sklopná dvířka': [
    fn('cela', 'vyklop', 'sklop'),
    props('celo', 'cm-fn-vyklop', 'cm-fn-sklop'),
  ],
  // Desky a tvary
  'Libovolný dílec ve skříni': [
    fn('desky', 'volna'),
    po(['cm-board-role'], props('pricka', 'cabinet-board-role', 'cabinet-board-orientation')),
  ],
  'Rozdělit desku': [fn('desky', 'rozdelit'), of('pricka', 'rozdelit')],
  'Otvor, výřez, výřez pro sifon': [
    fn('desky', 'vyrez'),
    of('bok', 'vyrez'),
    po(['cm-board-vyrezy'], props('police', 'cm-fn-vyrez', 'board-siphon')),
  ],
  'Výřez podle tvaru předmětu': [
    fn('desky', 'vyrezT'),
    po(['cm-board-vyrezy'], props('police', 'cutout-shape-pick')),
  ],
  'Vlastní obrys v Editoru 2D': [
    fn('desky', 'obrys'),
    of('bok', 'obrys'),
    po(['cm-board-hrany'], props('bok', 'board-outline-edit')),
  ],
  'Profil hrany po stranách': [
    fn('desky', 'hrana'),
    po(['cm-board-hrany'], props('bok', 'edge-profile-0', 'edge-profile-3')),
  ],
  'Trojúhelníková podpěra (`addBoard triangle`)': [
    fn('desky', 'trojuh'),
    of('police', 'trojuh'),
    po(['cm-fn-trojuh'], page('desky', 'cm-job-depth', 'cm-job-height')),
  ],
  'Rozměry, poloha, název, role, natočení, dekor, hrana': [
    po(['cm-board-palette'], props('pricka', 'tb-palette')),
    props('pricka', 'cm-board-decor', ...DESKA.map((k) => `cabinet-board-${k}`)),
    po(['cm-board-role'], props('pricka', ...ROLE.map((k) => `cabinet-board-${k}`))),
    po(['cm-board-hrany'], props('pricka', 'edge-profile-0')),
  ],
  'Zámek ruční úpravy': [props('pricka', 'cm-lock'), set(null, 'cm-set-zamky')],
  'Smazat, obnovit smazané': [
    { sel: 'pricka', ids: ['cm-delete'] },
    po(['cm-delete', 'cm-tab-nastavit', 'cm-set-zamky'], { sel: 'bok', ids: ['cm-restore'] }),
  ],
  // Čalounění a doplňky
  'Šest vzorů, vlastní vzor z AI': [
    fn('calouneni', ...VZORY),
    page('calouneni', 'cm-soft-ai'),
    { sel: 'bok', ids: ['cm-group-calouneni'] },
  ],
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
    fn('kovani', 'konzole', 'konzoleV', 'trny'),
    of('police', 'konzole', 'konzoleV', 'trny'),
    page('kovani', 'cm-bracket-ai'),
  ],
  'Háčky, věšáková lišta, zrcadlo, polička na čelo': [
    fn('kovani', 'hacky', 'vesLista', 'zrcadlo', 'policka'),
    of('celo', 'hacky', 'vesLista', 'zrcadlo'),
  ],
  'Totéž na bok a příčku': [
    of('bok', 'hacky', 'vesLista', 'zrcadlo', 'policka'),
    of('pricka', 'hacky', 'vesLista', 'zrcadlo', 'policka'),
    po(['cm-fn-hacky'], { sel: 'bok', ids: ['cm-job-board', 'cm-job-side', 'cm-job-count'] }),
  ],
  'Kolečka a nožky pod dno (`addFitting caster / foot`)': [
    fn('sokl', 'kolecka', 'nozky'),
    po(['cm-fn-kolecka'], page('sokl', 'cm-under-height', 'cm-under-count-6')),
  ],
  'Grafika na dílci: piktogramy tříděného odpadu, text, logo SVG nebo PNG': [
    fn('grafika', 'gr_plast', 'gr_papir', 'gr_sklo', 'gr_bio', 'gr_kovy', 'gr_smes', 'gr_karton'),
    fn('grafika', 'gr_text', 'gr_logo'),
    { sel: 'bok', ids: ['cm-group-grafika'] },
    { sel: 'celo', ids: ['cm-group-grafika'] },
    stul(fn('grafika', 'gr_text')),
  ],
  'LED pásek': [fn('kovani', 'led'), of('police', 'led'), stul(fn('doplnky', 'led'))],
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
  'Nohy a podnož z AI pro skříň, lavici a sestavu': [
    page('sokl', 'cm-fn-nohySoustr', 'cm-fn-podAi', 'cm-feet-ai'),
    asm('sokl', 'nohySoustr', 'podAi', 'nozky', 'kolecka'),
  ],
  'Šířka, výška, hloubka': [
    set(null, 'cm-width', 'cm-height', 'cm-depth'),
    stul(set(null, 'table-width', 'table-depth', 'table-height')),
  ],
  'Označení, název, natočení, výška nad podlahou': set(
    'poloha',
    'cp-mark',
    'cp-name',
    'cp-angle',
    'cp-elevation',
  ),
  'Kóta, zamknout míru, obnovit kóty': set('vykres', 'cm-fn-kota', 'cm-dim-lock', 'cm-dims-reset'),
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
  ...SESTAVA,
};

/** Řádky tabulek „Funkce | Dnes | V novém panelu | E“ oddílu 2 bez funkcí, které zrušil uživatel. */
function rows() {
  const doc = readFileSync(new URL('../../../../../docs/maketa-menu-nabytku.md', import.meta.url), 'utf8');
  const part = doc.slice(doc.indexOf('## 2. Soupis funkcí'), doc.indexOf('## 3.'));
  return part.split('\n').flatMap((line) => {
    const cells = line.split('|').map((x) => x.trim());
    return cells.length === 6 &&
      cells[1] !== 'Funkce' &&
      !/zrušeno uživatelem/i.test(line) &&
      !cells[1]?.startsWith('---')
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
      if (p.sestava) {
        const rig = asmRig(AssemblyMenu);
        rig.show(p.sestava, p.tab ?? 'pridat', p.page ?? null);
        expect(rig.ids()).toEqual(expect.arrayContaining([...p.ids]));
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
