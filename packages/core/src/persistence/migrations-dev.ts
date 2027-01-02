// Kroky migrace projektu 110 → 135 (vývojová fáze, většinou bez převodu): oddělené z migrations.ts kvůli
// limitu velikosti souboru (základ 33). Pořadí a obsah kroků beze změny.
import { withCeilings } from '../ceiling/project.ts';
import { withFootings } from '../footing/project.ts';
import { defaultSymbolCategories } from '../symbol/types.ts';
import type { DisplaySettings } from '../style/types.ts';
import { dormerCeilingOff, dormerEaveAsRoof } from '../dormer/project.ts';
import { handShowerOff } from './migrate-hand-shower.ts';
import { perforatedCeilings } from './migrate-perforated.ts';
import { keepSheetNames } from './migrate-sheet-name.ts';
import type { Migrations } from './migrate.ts';
import { displayV16toV17 } from '../style/migrate-v157.ts';
import { displayV17toV18 } from '../style/migrate-v170.ts';

export const DEV_STEPS: Migrations = {
  // 110 → 111 (vývojová fáze, bez převodu): Editor 2D ED2 – bloky `blocks` (prázdné), vlastník kresby `block`,
  // `DraftItem.pen` smí být null (Podle stylu) a volitelná `role`.
  110: (data) => ({ ...data, blocks: data['blocks'] ?? {} }),
  // 111 → 112 (vývojová fáze, bez převodu): Editor 2D ED2b – vlastnosti čáry hladiny `Layer.line`
  // (volitelné) a „Dle hladiny“ u kresby: `DraftItem.lineType` smí být null, pen / color null = Dle hladiny.
  111: (data) => data,
  // 112 → 113 (vývojová fáze, bez převodu): Editor 2D ED3/ED4 – kóta 2D jako druh kresby
  // (`DraftShape.kind: 'dim'` s body a volitelnými vazbami `refs`); vše nové.
  112: (data) => data,
  // 113 → 114 (vývojová fáze, bez převodu): Editor 2D ED5 – knihovna profilů `profiles` (prázdná, kreslený profil
  // = blok účelu Profil) a vlastní profil šatní tyče `SpaceRail.profile` (volitelný).
  113: (data) => ({ ...data, profiles: data['profiles'] ?? {} }),
  // 114 → 115 (vývojová fáze, bez převodu): kóta 2D druhu `linear` (vodorovná / svislá podle polohy, standard
  // ručního kreslení 2.20); zarovnaná kóta smí být navázaná na úseky čar (`refs` s `edge`).
  114: (data) => data,
  // 115 → 116 (vývojová fáze, bez převodu): atyp A3b – obrys dílce `Board.outline` a blok jeho kresby
  // `Board.outlineBlockId`, profily hran `Board.edgeProfiles`, profilové dílce `Cabinet.profileParts`,
  // dráha s oblouky `arcs`, `closed`, `plane`, `pathBlockId`; účely bloku `boardOutline`, `profilePath`; vše
  // volitelné.
  115: (data) => data,
  // 116 → 117 (vývojová fáze, bez převodu): atyp A3d – ohýbané desky `Cabinet.bentBoards` a lamelové obklady
  // `Cabinet.slatClads` (dráha podle obrysu `follow`); vše volitelné.
  116: (data) => data,
  // 117 → 118 (vývojová fáze, bez převodu – jen verze nastavení zobrazení 16): NZ3 – položky oken a dveří
  // zvlášť (`window.*` / `door.*`); úpravy `window.planSwing`, `doorLabel`, `doorTag` přestanou působit.
  117: (data) => {
    const display = data['display'] as DisplaySettings | undefined;
    return display ? { ...data, display: { ...display, schemaVersion: 16 } } : data;
  },
  // 118 → 119 (vývojová fáze, bez převodu): plochá střecha P4 – `WallLayer.variable` je 'slope' | 'level'
  // (spádová / vyrovnávací vrstva) místo ano/ne; deska má volitelný kačírkový pás `Slab.edgeStrip`.
  118: (data) => data,
  // 119 → 120: atyp A3c – styly čel `frontStyles` (prázdné) a volitelné `styleId` pole čela.
  119: (data) => ({ ...data, frontStyles: data['frontStyles'] ?? {} }),
  // 120 → 121 (vývojová fáze, bez převodu): střechy P3 – volitelné `RoofType.edgeProfiles` (prkno, žlab).
  120: (data) => data,
  // 121 → 122 (vývojová fáze, bez převodu): nábytek – volitelné `CabinetSpace.pullOuts` (výsuvné police).
  121: (data) => data,
  // 122 → 123 (vývojová fáze, bez převodu): stoly na míru A4 – volitelné `Cabinet.kind / table / accessories`.
  122: (data) => data,
  // 123 → 124 (vývojová fáze, bez převodu): posuvné dveře skříně – volitelné `Cabinet.sliding`.
  123: (data) => data,
  // 124 → 125 (vývojová fáze, bez převodu): jednotný předmět J1 – `Item.mount` místo `Item.host`.
  124: (data) => data,
  // 125 → 126 (vývojová fáze, bez převodu): zaoblené rohy pracovní desky – volitelné `Worktop.corners`.
  125: (data) => data,
  // 126 → 127 (vývojová fáze, bez převodu): jednotný předmět J2, J3 – díl výřez `ItemShape.cuts`, zrušen
  // `ItemType.cutout`; P2b PS2 + J6 – `source.custom`, `Item.stale`. Jediné doplnění: prázdné `itemTemplates`
  // (obecný kód prochází všechny sbírky modelu – starý soubor bez ní by spadl).
  126: (data) => ({ ...data, itemTemplates: data['itemTemplates'] ?? {} }),
  // 127 → 128 (vývojová fáze, bez převodu): sestavy nábytku A5 – prázdné `furnitureAssemblies`, volitelné
  // `Worktop.assemblyId / role` (horní krycí deska sestavy).
  127: (data) => ({ ...data, furnitureAssemblies: data['furnitureAssemblies'] ?? {} }),
  // 128 → 129 (vývojová fáze, bez převodu): P2b PS3 – tvary dílů šablony (válec, vytažený obrys, profil po
  // dráze), výřez `ItemCut.shape: 'polygon'`, `ItemBox.pieces`.
  128: (data) => data,
  // 129 → 130 (vývojová fáze, bez převodu): společné díly sestavy A5c – volitelné `Cabinet.shared`,
  // `Cabinet.plinthShared`; zrušeny `Worktop.assemblyId / role`.
  129: (data) => data,
  // 130 → 131 (vývojová fáze, bez převodu): J5 úchytky z modelu – pravidlo úchytky čel `{typeId?, …}` místo
  // `{kind, length}`; staré úchytky se nepřevádějí (zůstanou bez typu = tlačný otvírač).
  130: (data) => data,
  // 131 → 132 (vývojová fáze, bez převodu): KOV vlastní madla – uložení šablony `front` (úchytka čela),
  // pravidlo úchytky čel přijímá typ vlastní šablony.
  131: (data) => data,
  // 132 → 133 (vývojová fáze, bez převodu): úrovně podlaží jako modré značky okna – konce čar úrovní u pohledu
  // `Section.storeyLevelExtents` (nepovinné, chybí = výchozí konce).
  132: (data) => data,
  // 133 → 134 (vývojová fáze, bez převodu): funkce předmětu jako data (J4) – `ItemType.function` místo `kind`,
  // `ItemType.ifcClass?` a `electroTypeId?`, kus IFC třídu nenese. Starší typy bez funkce = nábytek.
  133: (data) => data,
  // 134 → 135 (bez převodu): `drawerHeights`, kolečka / nožky, konec follow uvnitř hrany, řezy výkresu atypu.
  134: (data) => data,
  // 135 → 136 (vývojová fáze): Značky 2D Z1 – prázdné `symbols` a výchozí `symbolCategories` (jako 110 bloky).
  135: (data) => ({
    ...data,
    symbols: data['symbols'] ?? {},
    symbolCategories: data['symbolCategories'] ?? defaultSymbolCategories(),
  }),
  // 136 → 137 (bez převodu): spoje pracovní desky v rohu a v T – `Worktop.junctions?` (E4f / 2).
  136: (data) => data,
  // 137 → 138 (bez převodu): knihovna nábytku A5b-1 – volitelný odkaz `library` u skříně a sestavy.
  137: (data) => data,
  // 138 → 139 (bez převodu): Z3 – šablony washbasin / wc / bathtub a `Block2D.itemSymbol?` (značka typu předmětu).
  138: (data) => data,
  // 139 → 140 (bez převodu): S2 – člen skupiny (`Group.memberIds`) smí být id sestavy nábytku.
  139: (data) => data,
  // 140 → 141 (bez převodu): A5b-2 – `library.hash?` (otisk obsahu kopie z knihovny nábytku).
  140: (data) => data,
  // 141 → 142 (bez převodu): sokl na nožkách – `corpus.plinthStyle: 'legs'` a volitelné `corpus.legs`, pokos
  // soklu `Board.miter` (navrh-nozky).
  141: (data) => data,
  // 142 → 143 (bez převodu): popiska nábytku v kolečku – volitelné `leader` popisky; `elbow` = střed kolečka;
  // volitelné `manualMark` skříně a předmětu = označení zapsal člověk.
  142: (data) => data,
  // 143 → 144 (bez převodu): pokos `Board.miter` rozlišuje vnitřní a vnější roh a stranu líce, vratky soklu
  // „dokola“ (navrh-nozky etapa 2).
  143: (data) => data,
  // 144 → 145 (bez převodu): typy popisek nábytku `display.labelTypes` a `labelDefaults`; vazba popisky má místo
  // `fields` volitelný `typeId`. Starší popiska dostane výchozí typ Kolečko.
  144: (data) => data,
  // 145 → 146 (bez převodu): 3D tvary – díl vlastní šablony `PartShape` umí `revolve`, `tube`, `loft` (s `hollow`,
  // `shell`, u obrysu `fillet`, `slope` a `edge`), díl role `odečíst` s volitelným `from`; vestavěné zařizovací
  // předměty mají další míry (chybějící = výchozí) a dvě nové šablony.
  145: (data) => data,
  // 146 → 147 (bez převodu): typy popisek oken a dveří – `labelDefaults` má klíče podle místa popisky, výplň
  // otvoru volitelné `labelTypes` a `tagLeader`. Chybějící typy doplní vestavěné.
  // Osazení do nábytku – volitelné `seating` u typu předmětu a u vlastní šablony; chybějící = výchozí osazení šablony.
  146: (data) => data,
  // 147 → 148 (bez převodu): vlastní díly nábytku – uložení šablony `tableBase` a `shelfSupport`, volitelné `takes`;
  // stůl `base: 'custom'` s `baseTypeId` a `baseCount` místo `profileId`; konzole police `fittings[].typeId`.
  // Popisky stěn – značka stěny má volitelný typ popisky `WallTag.typeId`, vrstva stromu `match.labels`
  // (Popisky › Popisky nábytku; starší projekt má popisky nábytku dál v Textech).
  147: (data) => data,
  // 148 → 149 (bez převodu): 3D pohled na výkrese – `View3d` má volitelné `camera`, `scale`, `paperWidth`,
  // `openCabinets` a `inViews`; kresba výkresu smí mít zdroj `view3d`.
  148: (data) => data,
  // 149 → 150 (bez převodu): čalounění – tvar dílu šablony `cushion`, uložení `upholstery`, kování `fittings[]`
  // druhu `upholstery` s volitelnými `side`, `inset`, `cols`, `rows`, `gap`, `thickness` a `params`.
  149: (data) => data,
  // 150 → 151 (bez převodu): typ trámu má volitelné výchozí zakončení `startCut` / `endCut`, prvek krovu `role`,
  // třídu `ifcClass` a popis do výpisu `description`; popis má i typ zábradlí. Chybějící = jako dosud.
  150: (data) => data,
  // 151 → 152 (bez převodu): popisky v řezech a pohledech – posunuté popisky oken, dveří a stěn
  // `Section.labelOffsets` (nepovinné, chybí = výchozí místa).
  151: (data) => data,
  // 152 → 153 (bez převodu): terén T1a – nepovinná část `site` (pozemek, terén ze sítí výšek, parcely, letecký
  // snímek) a nepovinné `terrain` u 3D pohledu. Chybí = projekt bez terénu, nic se nemění.
  152: (data) => data,
  // 153 → 154 (bez převodu): typ schodiště a typ vikýře mají volitelný popis do výpisu `description`; chybí = název.
  153: (data) => data,
  // 154 → 155 (bez převodu): základy – části `footings` a `footingTypes`, vztah `foundation` a pohled druhu
  // `foundation` (půdorys základů); starší projekt základy nemá.
  154: withFootings,
  // 155 → 156 (bez převodu): základy – typ má volitelný výchozí horní líc `top`, projekt
  // volitelné meze kontroly `foundationRules`, výkaz nový zdroj `footings`. Chybí = výchozí.
  155: (data) => data,
  // 156 → 157 (bez převodu): situace – pohled druhu `site` s nepovinným `sitePlan` (podklady, posunutá čísla), parcela
  // má nepovinné místo čísla, den stažení, druh, využití a označení, snímek `use: 'plan'`, pozemek `parcelsBox`.
  156: (data) => data,
  // 157 → 158 (bez převodu – jen verze nastavení zobrazení 17): NZ5 – značka schodiště jsou položky `stair.*`
  // stylu a pohledu; dřívější `stairSymbol` ve stylu přestane působit.
  157: (data) => {
    const display = data['display'] as Record<string, unknown> | undefined;
    return display ? { ...data, display: { ...displayV16toV17(display), schemaVersion: 17 } } : data;
  },
  // 158 → 159 (bez převodu): výplň půdorysné značky typu předmětu má nepovinné otvory `holes`.
  158: (data) => data,
  // 159 → 160 (bez převodu): díl šablony předmětu má sloučení `join` a tvary `sweep` (dráha) a `trim` (lem, šev).
  159: (data) => data,
  // 160 → 161 (bez převodu): situace S2 – pozemek má nepovinnou katastrální mapu, názvy ulic a území, parcela „čím je
  // dotčená“ a vlastníka, obrázek druh, `sitePlan` předvolbu a otočení; výkaz zdroje `plots` a `site-legend`.
  160: (data) => data,
  // 161 → 162 (bez převodu): základ má tvar patka (místo `point`, délka částí, odsazení Y, natočení), spára patky
  // je nepovinná, vztah `foundation` vede i na sloupek a deska má funkci `base` (základová).
  161: (data) => data,
  // 162 → 163 (bez převodu): terén T1b – výšková kóta v řezu může mít cíl `ground` (čára rostlého terénu), kóta terénu
  // bez zadaného RT ho bere z terénu, styl a pohled mají položky `terrain.*`.
  162: (data) => data,
  // 163 → 164 (bez převodu): výškový pás typu stěny má nepovinné posunutí líce (`offset`) a typ stěny nepovinné
  // zakončení povrchu u otvorů a na volném konci (`wrapOpenings`, `wrapEnds`).
  163: (data) => data,
  // 164 → 165 (bez převodu): situace S3 – pozemek má nepovinné přípojky `utilities`, obrázek druh `survey` a `network`
  // s druhem sítě `layer` a smí být PNG.
  164: (data) => data,
  // 165 → 166 (bez převodu): terén T1c – zdroj terénu může být zaměření geodeta (`points`: body s původem výšky a nastavení
  // čtení) a terén má nepovinnou hranici zaměření, přechod do okolí a nejdelší hranu na okraji.
  165: (data) => data,
  // 166 → 167 (bez převodu): základový pas má nepovinné odskoky spáry (`steps`) a prostupy (`openings`), ruční překrytí
  // betonu v odskoku (`manual.stepOverlap`) a kontroly základů mez prostupu (`foundationRules.opening`).
  166: (data) => data,
  // 167 → 168 (bez převodu): situace S4 – pozemek má nepovinný seznam ochran a omezení `limits`, výkaz zdroj
  // `site-limits`.
  167: (data) => data,
  // 168 → 169 (bez převodu): základy Z4 – typ má nepovinný zemnicí pásek `earthStrip` a izolaci `cover`, pas sklopené řezy,
  // vývody, izolaci ručně a posuny poznámek, vazba popisky `link` místo `spot` a polohu `along`.
  168: (data) => data,
  // 169 → 170 (bez převodu): zkosený tvar základu – část typu má nepovinnou výšku zkosení `taperHeight`.
  169: (data) => data,
  // 170 → 171 (bez převodu – jen verze nastavení zobrazení 18): NZ6 – kóty, písmo, razítko místnosti, výškové kóty
  // a popisky terénu jsou položky kresby stylu a pohledu; dřívější pole stylu přestanou působit.
  170: (data) => {
    const display = data['display'] as Record<string, unknown> | undefined;
    return display ? { ...data, display: { ...displayV17toV18(display), schemaVersion: 18 } } : data;
  },
  // 171 → 172 (bez převodu): terén T2 – terén má nepovinné terénní hrany `breaklines`, bod zaměření patu zídky `low`, čtení
  // souboru kódy hran `edgeCodes`.
  171: (data) => data,
  // 172 → 173 (bez převodu): ostění O1 – vrstva skladby má nepovinný příznak `reveal`, typ okna i výplň otvoru napojení
  // vrstev `revealWrap` a tloušťku izolace v ostění `insulationReveal`; obojí i přetažení má nepovinnou horní míru (`…Top`).
  172: (data) => data,
  // 173 → 174 (bez převodu): výpis oken a výpis dveří zvlášť – zdroj výkazu `doors`, výkaz má nepovinný obrázek `picture`
  // a podobu `form`, vložený výkaz na výkrese lomení `source.layout` (ručně, nebo místo na listu a číslo části).
  173: (data) => data,
  // 174 → 175 (bez převodu): čalouněný panel – uložení předmětu smí být i na stěně, na kterékoli ploše dílce s úhlem
  // a zrcadlením a mezi dvěma skříněmi (`kind: 'between'`), čalounění šablony má nepovinné zaoblení rohů `corner`;
  // nohy stolu – `table` má nepovinné odsazení od boků `insetSide`, natočení `legRoll` / `railRoll`,
  // profil lubů `railProfileId` a nohy a luby upravené zvlášť nebo přidané `bars`.
  174: (data) => data,
  // 175 → 176 (bez převodu): menu nábytku E7 – závěs dvířek smí být i nahoře a dole (`hinge`), kování má druhy LED pásek
  // `led` (hrana `edge`, `offset`, `ends`, `recessed`) a podnož `base`, nožka smí mít typ `typeId`; uložení šablony
  // `leg` (noha nábytku); nohy stolu mají nepovinný sklon `legTilt` / `tilt`, patu `legTip` / `tip` a tvar z AI
  // `legTypeId` / `typeId`, profilový dílec `taper`, `level` a `typeId`.
  175: (data) => data,
  // 176 → 177 (bez převodu): posuvné dveře podle kování – `sliding.system` místo `mount`, nepovinná nosná kolejnice `carrier` a
  // ruční míry `gap`, `setback`, `topRailWidth` / `topRailHeight`, `bottomRailWidth` / `bottomRailHeight`.
  176: (data) => data,
  // 177 → 178 (bez převodu): zakrývání v půdorysu – skříň, předmět, typ předmětu a pracovní deska mají nepovinné
  // pořadí `planOrder` (u kusu předmětu i `auto`), značka 2D `planOrder` a výšku `planHeight`.
  177: (data) => data,
  // 178 → 179: podhledy P1 – části `ceilings` a `ceilingTypes` (starší projekt je má prázdné).
  178: (data) => withCeilings(data),
  // 179 → 180: výkres jednoho kusu nábytku – záznamy `pieceDrawings`; řez, pohled a 3D pohled mají nepovinnou vazbu
  // `piece`, kresba na listu nepovinné otočení `rotation`, rámeček listu `hidden`, popiska další hroty `tips`, kóta v řezu
  // posun čísla `textShift` a odkaz na vrchol obrysu (`point` + `vertex`). Odkazy `drawing` skříně a sestavy zanikly.
  179: (data) => ({ ...data, pieceDrawings: data['pieceDrawings'] ?? {} }),
  // 180 → 181: podhledy P3 – volitelné `Ceiling.levels`; starší podhled úrovně nemá.
  180: (data) => data,
  // 181 → 182: grafika na dílci (atyp A6) – nahrané soubory `assets`, kování smí být druhu `graphic` s polem `graphic`.
  181: (data) => ({ ...data, assets: data['assets'] ?? {} }),
  // 182 → 183: složky v Obsah › Pohledy jsou záznamy `viewFolders` s pořadím a pohledy; pole `folder` pohledu zaniklo.
  182: (data) => ({ ...data, viewFolders: {} }),
  // 183 → 184: směr řezu – skříň smí mít `editorLook`, pohled výkresu kusu `look`; chybějící = výchozí směr.
  183: (data) => data,
  // 184 → 185: podhledy P4 – druhy hran `ceilingEdgeTypes`, volba tvaru `Ceiling.edges` a `wallEdges`, oblouky a
  // poloměr rohů vlastního obrysu i úrovně; starší projekt je nemá.
  184: (data) => ({ ...data, ceilingEdgeTypes: data['ceilingEdgeTypes'] ?? {} }),
  // 185 → 186: spotřebiče v lince – přihrádka smí mít `appliance`, korpus `backGap` a `bay`; chybějící = beze změny.
  185: (data) => data,
  // 186 → 187: výkres podhledů – pohled na strop smí mít `ceilingSheet`, řez `ceilingDetail`, kóty odkaz na podhled
  // (`ceiling`, `ceilingDetail`, strany `edge` a `back`), výkazy zdroje `ceiling-legend` a `ceilings`.
  186: (data) => data,
  // 187 → 188: zařízení v podhledu – elektro prvek smí mít `inCeiling` a `body`, typ `body` a druh `ceiling`; starší
  // projekt je nemá a zůstává beze změny.
  187: (data) => data,
  // 188 → 189: projekt nese vlastní předlohy podhledů, Moje atypy a jejich kategorie; starší projekt je má prázdné
  // (co je v prohlížeči, tam zůstává a do projektu se přidá na pokyn).
  188: (data) => ({
    ...data,
    ceilingPresets: data['ceilingPresets'] ?? {},
    atypLibrary: data['atypLibrary'] ?? {},
    atypCategories: data['atypCategories'] ?? {},
  }),
  // 189 → 190: zařizovací předměty Z2 – šablony sprchy, zástěny a baterií, IFC třída IfcValve; starší projekt je nemá.
  189: (data) => data,
  // 190 → 191: výkres koupelny Z3 – kóta smí mířit na předmět (`outline: 'item'`), výkres obkladu smí mít `fixtures`,
  // šablony zařizovacích předmětů mají míry vývodů; starší projekt nic z toho nemá, chybějící míra = výchozí hodnota.
  190: (data) => data,
  // 191 → 192: předstěna Z4 – stěna smí mít `front` (líc stěny za ní); starší nízké stěny zůstanou stěnami.
  191: (data) => data,
  // 192 → 193: zbylé předměty koupelny Z5 – nové šablony (dvojumyvadlo, bidet, vany…) a ruční sprcha; starší sprcha ji má
  // vypnutou.
  192: handShowerOff,
  // 193 → 194: dřez s odkapem, výlevka, pračka, sušička a otopný žebřík (Z5 B) – jen nové šablony; starší projekt je nemá.
  193: (data) => data,
  // 194 → 195: výpis zařizovacích předmětů Z6 – typ předmětu smí mít výrobek `product`, popiska místo `fixture`, výkaz zdroje
  // `sanitary` obrázek a nové sloupce; starší projekt nic z toho nemá a jeho výkaz zůstává beze změny.
  194: (data) => data,
  // 195 → 196: kazety, lamely a akustika podhledů P9 – úroveň a předloha smí mít `gridStart` (chybí = od středu), skladba
  // dělení `perforated`; děrovaná deska PO6 z knihovny ho dostane. Výkres pojmenovaný po tabulce si název nechá.
  195: (data) => keepSheetNames(perforatedCeilings(data)),
  // 196 → 197: podhled v podkroví P10 – podhled smí mít `attic` (vede po šikminách); starší ho nemá a zůstává vodorovný.
  196: (data) => data,
  // 197 → 198: kaslík na trám – nová část `beamBoxes`; starší projekt kaslíky nemá.
  197: (data) => ({ ...data, beamBoxes: data['beamBoxes'] ?? {} }),
  // 198 → 199: místní úpravy u stylu – pohled smí mít `localByStyle` (úpravy odložené u jiných stylů); starší pohled je
  // nemá a jeho platné úpravy zůstávají v `local`.
  198: (data) => data,
  // 199 → 200: venkovní stínění – typ okna a výplň otvoru smí mít `shading` (žaluzie, roleta i screen); starší projekt ho
  // nemá a okna zůstávají bez stínění.
  199: (data) => data,
  // 200 → 201: výpis venkovního stínění – výkaz nový zdroj `shading` a sloupec `shading` ve výpisu oken; starší projekt je
  // nemá a jeho výkazy zůstávají beze změny.
  200: (data) => data,
  // 201 → 202: skryté čáry – půdorys a řez smí mít `hiddenLines`; starší výkres je nemá a kreslí všechny čáry.
  201: (data) => data,
  // 202 → 203: kaslík na trám smí mít `upTo` (k čelu dojde šikmina místo rovného stropu); starší kaslíky ho nemají a rovný
  // strop se k nim protahuje dál.
  202: (data) => data,
  // 203 → 204: dutý bedněný okap – vikýř má nastavení okapu, typ střechy smí mít podbití `hollow` s výškou čela a střecha
  // `hollowEave`; starší vikýř dostane okap podle typu střechy, kreslí se stejně.
  203: dormerEaveAsRoof,
  // 204 → 205: rovný podhled vikýře – vikýř má `flatCeiling` a `clearHeight`, podhled smí nést `generator` a obrys
  // `rises` (čelo k šikmině); starší vikýř ho má vypnutý a podhledy zůstávají beze změny.
  204: dormerCeilingOff,
  // 205 → 206: zeď smí mít `plateDetail` (odchylka od detailu pod pozednicí); starší zeď ho nemá a zdivo pod pozednicí
  // končí rovně s izolací pod bedněním (uživatel 1. 1. 2027 „Ano, u všech“).
  205: (data) => data,
  // 206 → 207: zeď smí mít `ringBeam` (věnec na vršku zdi); starší zeď ho nemá a věnce z trámů zůstávají trámy.
  206: (data) => data,
  // 207 → 208 (zobrazení 19): pravidlo grafiky smí mít podmínku `part` (jen řezaná část prvku); starší projekt ji nemá,
  // pravidla, kombinace ani sady se nemění – šedou pro všechno řezané si uživatel přidá sám.
  207: (data) => {
    const display = data['display'] as Record<string, unknown> | undefined;
    return display ? { ...data, display: { ...display, schemaVersion: 19 } } : data;
  },
  // 208 → 209: kóta smí vést k ose okna a dveří (`axis` s `openingId`), k hranici vrstev stěny (`layer`, `boundary`) a k rámu
  // střešního okna (`roofWindow`); starší kóty nic z toho nemají a zůstávají beze změny.
  208: (data) => data,
  // 209 → 210: projekt smí mít `setHidden` (prvky skryté sadou zobrazení); starší ho nemá, nic se nemění.
  209: (data) => data,
  // 210 → 211: kóta v řezu smí vést k hranici vrstev a k líci šikmé střechy (`layer` s `band` a `spot`, obojí nepovinné) a měřit kolmo k šikmině
  // (`aligned`); starší kóty nic z toho nemají a zůstávají beze změny.
  210: (data) => data,
  // 211 → 212: vrstva skladby smí mít `line` (čára na jedné hraně vrstvy v řezu); starší skladby ji nemají a kreslí se
  // beze změny.
  211: (data) => data,
  // 212 → 213: kaslík smí mít `partWidths` (ruční šířka zvlášť pro každou část délky); starší kaslíky ji nemají a zůstávají
  // beze změny.
  212: (data) => data,
  // 213 → 214: filtr výkazu smí mít `conditions` (podmínky na vlastnosti prvků); starší výkazy je nemají a ukazují totéž.
  213: (data) => data,
  // 214 → 215: projekt má `tableStyles` (styly tabulek výkazů) a výkaz smí mít `look` (styl a odchylku); starší projekt
  // žádný styl nemá a výkazy se kreslí beze změny.
  214: (data) => ({ ...data, tableStyles: data['tableStyles'] ?? {} }),
};
