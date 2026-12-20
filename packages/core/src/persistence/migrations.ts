// Seznam migrací projektu (vyčleněno z project-file.ts kvůli velikosti, základ 33). Nová migrace = řádek zde.
import { withWorktops } from '../worktop/project.ts';
import { withItems } from '../item/project.ts';
import { withCabinets } from '../cabinet/project.ts';
import type { DisplaySettings } from '../style/types.ts';
import { withFurnitureDisplayV97 } from './furniture-v97.ts';
import { withFinishLayer } from '../style/presets/finish-layer.ts';
import { view3dJointStates, withJointLayers } from '../style/presets/joint-layers.ts';
import { HATCH_TREE_PRESETS, TREE_PRESETS_V98, withLayerTree } from '../style/presets/layer-tree.ts';
import { projectV24toV25 } from '../style/migrate-v8.ts';
import { projectV15toV16 } from '../composition/migrate-v15.ts';
import { projectV1toV2 } from '../hatch/migrate-v1.ts';
import { projectV2toV3 } from '../wall-type/migrate-v2.ts';
import { projectV3toV4 } from '../junction/migrate-v3.ts';
import { projectV4toV5 } from '../wall-height/migrate-v4.ts';
import { projectV5toV6 } from '../hatch/migrate-v2.ts';
import { projectV6toV7 } from '../opening/migrate-v6.ts';
import { projectV7toV8 } from '../dimension/migrate-v7.ts';
import { projectV8toV9 } from '../wall/migrate-v8.ts';
import { projectV9toV10 } from '../view/migrate-v9.ts';
import { projectV10toV11 } from '../style/migrate-v3.ts';
import { projectV11toV12 } from '../view/migrate-v11.ts';
import { projectV12toV13 } from '../wall-props/migrate-v12.ts';
import { projectV13toV14 } from '../schedule/migrate-v13.ts';
import { projectV14toV15 } from '../tag/migrate-v14.ts';
import { projectV16toV17 } from '../slab/migrate-v16.ts';
import { projectV17toV18 } from '../style/migrate-v5.ts';
import { projectV18toV19 } from '../slab-opening/migrate-v18.ts';
import { projectV19toV20 } from '../style/migrate-v6.ts';
import { projectV20toV21 } from '../view-3d/migrate-v20.ts';
import { projectV21toV22 } from '../schedule/migrate-v21.ts';
import { projectV22toV23, projectV23toV24 } from '../room/migrate-v22.ts';
import { projectV25toV26 } from '../view-3d/migrate-v25.ts';
import { projectV26toV27 } from '../covering/migrate-v26.ts';
import { projectV27toV28 } from '../covering/migrate-v27.ts';
import { projectV28toV29 } from '../slab/migrate-v28.ts';
import { projectV29toV30 } from '../opening/migrate-v29.ts';
import { projectV30toV31 } from '../section/migrate-v30.ts';
import { projectV31toV32 } from '../section/migrate-v31.ts';
import { projectV32toV33 } from '../level-dim/migrate-v32.ts';
import { projectV33toV34 } from '../level-dim/migrate-v33.ts';
import { projectV34toV35 } from '../level-dim/migrate-v34.ts';
import { projectV35toV36 } from '../section-dim/migrate-v35.ts';
import { projectV36toV37 } from '../electro/project.ts';
import { projectV37toV38 } from '../electro/migrate-v37.ts';
import { projectV38toV39 } from '../composition-tag/migrate-v38.ts';
import { projectV39toV40, projectV40toV41 } from '../composition-tag/migrate-v39.ts';
import { projectV41toV42 } from '../roof/project.ts';
import { projectV62toV63 } from '../slab-roof/library.ts';
import { projectV63toV64 } from '../drafting/migrate-v63.ts';
import { projectV64toV65 } from '../roof-overhang/library.ts';
import { projectV65toV66 } from '../wall/migrate-v65.ts';
import { projectV66toV67 } from '../wall/migrate-v66.ts';
import {
  projectV67toV68,
  projectV68toV69,
  projectV72toV73,
  projectV73toV74,
  projectV74toV75,
} from '../stair/project.ts';
import { projectV69toV70, projectV70toV71, projectV71toV72 } from '../railing/project.ts';
import { projectV75toV76 } from '../room-elevation/migrate-v75.ts';
import { beforeAppearances } from '../appearance/migrate-before.ts';
import { beforePhysics, projectV76toV77 } from '../material/migrate-v76.ts';
import { projectV77toV78 } from '../material/migrate-v77.ts';
import { projectV78toV79 } from '../style/items/migrate-v12.ts';
import { projectV79toV80 } from '../division/migrate-v79.ts';
import { projectV80toV81 } from '../style/migrate-v80.ts';
import { projectV81toV82 } from '../style/migrate-v81.ts';
import { projectV82toV83 } from '../slab/migrate-v82.ts';
import { projectV42toV43 } from '../section/migrate-v42.ts';
import { projectV43toV44 } from '../join-priority/migrate-v43.ts';
import { projectV44toV45 } from '../electro/migrate-v44.ts';
import { projectV45toV46 } from '../level-dim/migrate-v45.ts';
import { projectV46toV47 } from '../beam/project.ts';
import { projectV47toV48 } from '../roof-frame/project.ts';
import { projectV48toV49 } from '../group/project.ts';
import { projectV49toV50 } from '../junction/migrate-v49.ts';
import { projectV50toV51 } from '../beam/migrate-v50.ts';
import { projectV51toV52 } from '../window/migrate-v51.ts';
import { projectV52toV53 } from '../window/migrate-v52.ts';
import { projectV53toV54 } from '../beam/migrate-v53.ts';
import { projectV54toV55 } from '../style/migrate-v9.ts';
import { projectV55toV56 } from '../style/migrate-v10.ts';
import { projectV56toV57 } from '../style/migrate-v11.ts';
import { projectV57toV58 } from '../schedule/cut-list.ts';
import { projectV59toV60 } from '../room/migrate-v59.ts';
import { projectV58toV59, projectV60toV61, projectV61toV62 } from '../dormer/project.ts';
import type { MigrationStep, Migrations } from './migrate.ts';
import { projectV83toV84 } from '../style/migrate-v83.ts';
import { projectV84toV85 } from '../roof-overhang/migrate-v84.ts';

/**
 * Migrace projektu: klíč = verze, ze které se převádí. 1 → 2: šrafy jako knihovna (základ 34);
 * 2 → 3: prodloužení vrstev typu stěny (plán stěn Z1); 3 → 4: „nespojovat“ u napojení (Z2);
 * 4 → 5: vršek „podlaží + N“ a horní profil stěny (Z3); 5 → 6: měřítko šraf a odvozené šrafy;
 * 6 → 7: otvory a rovina řezu pohledu (Z4); 10 → 11: konce stěn a značka osy v grafice (Z6);
 * 11 → 12: filtr rekonstrukce pohledu; 12 → 13: vlastnosti typů stěn (Z7);
 * 13 → 14: značky typů a výkazy (Z8); 14 → 15: značky typu stěn v půdorysu (Z8);
 * 15 → 16: skladby; 16 → 17: typy desek (D1); 17 → 18: barva povrchu ve 3D v grafice;
 * 18 → 19: otvory v deskách (D3); 19 → 20: sytá žlutá povrchu bouraných ve 3D;
 * 20 → 21: průhlednost povrchu ve 3D a 3D pohledy; 21 → 22: výkaz desek;
 * 22 → 23: místnosti; 23 → 24: kategorie místností;
 * 24 → 25: velikosti razítka místnosti; 25 → 26: vzhled 3D pohledu (projekce, režim, slunce, řez, mřížka);
 * 26 → 27: úpravy povrchů a výkaz povrchů; 27 → 28: výkaz dlaždic (spárořez);
 * 28 → 29: vazba obrysu desky (místnost / stěny); 29 → 30: podlaha v otvoru (floorSplit);
 * 30 → 31: řezy a pohledy (fasády), šrafa materiálu desek v řezu;
 * 31 → 32: zalomený řez (body čáry), vzdálená oblast, styly řezu, skupina anotací Řezy a pohledy;
 * 32 → 33: výškové kóty v řezech (ČSN 01 3420), velikost praporku na papíře;
 * 33 → 34: výškové kóty v půdorysu; 34 → 35: skupina anotací Výškové kóty (ve všech stylech), text kóty;
 * 35 → 36: délkové kóty v řezech; 36 → 37: elektro (skupiny, knihovna typů, prvky, sada Elektro);
 * 37 → 38: elektro podle legendy uživatele (skupina Stínění, knihovna verze 2).
 * 41 → 42: střechy (typy střech, skladby a materiály z knihovny);
 * 42 → 43: automatické pohledy 1–4 kolem budovy, názvy pohledů jen světová strana („Jižní“);
 * 43 → 44: priority spojování jako tabulka úrovní (materiál → úroveň místo čísla 0–999);
 * 44 → 45: vlastní odstíny elektro skupin Data a Řízení; 45 → 46: výškové kóty ve skupinách stylů;
 * 46 → 47: trámy krovu (typy trámů, dřevo C24, vrstva Krov); 47 → 48: generátory krovu;
 * 48 → 49: skupiny prvků a typy skupin; 50 → 51: tvar průřezu typu trámu, ocel S235 a ocelové profily;
 * 51 → 52: typy oken a dveří a Výpis oken a dveří; 52 → 53: kování oken a dveří;
 * 53 → 54: pásek krovu zadaný výškou napojení na sloupek od podlahy (footHeight místo arm);
 * 54 → 55: číslo kóty 1 mm nad kótovací čarou (zobrazení 9 → 10);
 * 55 → 56: nastavení kót ve stylech (zobrazení 10 → 11); 56 → 57: písmo výkresu stylu (zobrazení 11 → 12);
 * 57 → 58: Kusovník krovu a Řezivo po průřezech (výchozí výkazy); 62 → 63: typ Strop podkroví;
 * 63 → 64: 2D kresba (drafts); 64 → 65: přesah a podbití střech; 65 → 66: lichoběžníková stěna; 66 → 67: stěna z obrysu;
 * 67 → 68: schodiště (S1); 68 → 69: nášlapy, schodnice, podpory a patka schodiště; 69 → 70: zábradlí (S3); 70 → 71: kotvení a místo sloupků zábradlí na stupni;
 * 71 → 72: profily madla a sloupku, přesah madla na obou koncích, prodloužení konců zábradlí;
 * 72 → 73: čtyři konstrukce schodiště (schodnicové, konzolové se stěnou);
 * 73 → 74: zabíhavé stupně (metoda vyrovnání schodiště, nejmenší šířka zabíhavého stupně v sadě pravidel);
 * 76 → 77: fyzikální vlastnosti materiálu λ, ρ, c, μ (starší kroky je nedávají – LIBRARY_STEPS);
 * 79 → 80: plochy přes zóny → dělení ploch (čáry a díly); 81 → 82: šrafa materiálu schodiště v řezu;
 * 82 → 83: vazba desky po hranách (stará vazba na stěny a zámky pryč, hrany naváže dotyk po načtení).
 */
const STEPS: Migrations = {
  1: projectV1toV2,
  2: projectV2toV3,
  3: projectV3toV4,
  4: projectV4toV5,
  5: projectV5toV6,
  6: projectV6toV7,
  7: projectV7toV8,
  8: projectV8toV9,
  9: projectV9toV10,
  10: projectV10toV11,
  11: projectV11toV12,
  12: projectV12toV13,
  13: projectV13toV14,
  14: projectV14toV15,
  15: projectV15toV16,
  16: projectV16toV17,
  17: projectV17toV18,
  18: projectV18toV19,
  19: projectV19toV20,
  20: projectV20toV21,
  21: projectV21toV22,
  22: projectV22toV23,
  23: projectV23toV24,
  24: projectV24toV25,
  25: projectV25toV26,
  26: projectV26toV27,
  27: projectV27toV28,
  28: projectV28toV29,
  29: projectV29toV30,
  30: projectV30toV31,
  31: projectV31toV32,
  32: projectV32toV33,
  33: projectV33toV34,
  34: projectV34toV35,
  35: projectV35toV36,
  36: projectV36toV37,
  37: projectV37toV38,
  38: projectV38toV39,
  39: projectV39toV40,
  40: projectV40toV41,
  41: projectV41toV42,
  42: projectV42toV43,
  43: projectV43toV44,
  44: projectV44toV45,
  45: projectV45toV46,
  46: projectV46toV47,
  47: projectV47toV48,
  48: projectV48toV49,
  49: projectV49toV50,
  50: projectV50toV51,
  51: projectV51toV52,
  52: projectV52toV53,
  53: projectV53toV54,
  54: projectV54toV55,
  55: projectV55toV56,
  56: projectV56toV57,
  57: projectV57toV58,
  58: projectV58toV59,
  59: projectV59toV60,
  60: projectV60toV61,
  61: projectV61toV62,
  62: projectV62toV63,
  63: projectV63toV64,
  64: projectV64toV65,
  65: projectV65toV66,
  66: projectV66toV67,
  67: projectV67toV68,
  68: projectV68toV69,
  69: projectV69toV70,
  70: projectV70toV71,
  71: projectV71toV72,
  72: projectV72toV73,
  73: projectV73toV74,
  74: projectV74toV75,
  75: projectV75toV76,
  76: projectV76toV77,
  77: projectV77toV78,
  78: projectV78toV79,
  79: projectV79toV80,
  80: projectV80toV81,
  81: projectV81toV82,
  82: projectV82toV83,
  83: projectV83toV84,
  84: projectV84toV85,
  // Vývojová fáze: P4 krokve v přesahu (layerOverhang 'rafters') bez převodu dat, jen nová verze.
  85: (p) => p,
  // 86 → 87: výkres obkladu má volitelné `offsets` (posuny výřezů, PR1210-2) – nic se nepřevádí.
  86: (data) => data,
  // 87 → 88: projekt má volitelné `info` (informace o projektu, výkresy V1) – nic se nepřevádí.
  87: (data) => data,
  // 88 → 89 (vývojová fáze): skříně (nábytek N1) – bez převodu dat, jen prázdný seznam skříní.
  88: (p) => withCabinets(p),
  // 89 → 90 (vývojová fáze): šrafa má volitelné `units` a `module`, materiál výchozí povrch (`appearanceId`),
  // zobrazení povrchy (`display.appearances`), prvek přepisy ploch (`surfaces`; povrchové šrafy); typ úpravy
  // povrchu odkazuje na povrch (`appearanceId`, `align`) místo vlastního `tile` a `shade`, povrch má `format`
  // a `scale` (Rozhodl Code 24) – nic se nepřevádí (pokyn 2026-12-09).
  89: (data) => data,
  // 90 → 91: výkresy V2 – prázdné `sheets` a `sheetFolders` (volitelné `display.sheetGraphics` beze změny).
  90: (data) => ({ ...data, sheets: {}, sheetFolders: {} }),
  // 91 → 92 (vývojová fáze): střešní okno – typ má `roof` (montáž, ryska, obložení, viditelná šíře lemování),
  // otvor v desce `roofPlace` a výplň (STAV-okna-dvere RC 48–50) – nic se nepřevádí (pokyn 2026-12-09).
  91: (data) => data,
  // 92 → 93 (vývojová fáze): plochá střecha P1 – prázdné `drains` (vpusti); deska má volitelné `drainage`
  // a funkci `roof`, vrstva skladby `variable` je spádová – nic jiného se nepřevádí.
  92: (data) => ({ ...data, drains: {} }),
  // 93 → 94 (vývojová fáze): předměty – volný nábytek P1 + P2 – bez převodu dat, jen prázdné seznamy.
  93: (p) => withItems(p),
  // 94 → 95 (vývojová fáze): plochá střecha P2 – stěna má volitelné `coping` (oplechování), typ desky
  // `upturn` a `walkable` – nic se nepřevádí (pokyn 2026-12-09).
  94: (data) => data,
  // 95 → 96 (vývojová fáze): plochá střecha P3 – prázdné `drainTypes`; vpusť má volitelné `typeId`, spád
  // `lines`, otvor `scupper`, projekt `drainageRules` – nic jiného se nepřevádí.
  95: (data) => ({ ...data, drainTypes: {} }),
  // 96 → 97 (vývojová fáze): sada Nábytek – skupina anotací, pravidla, kombinace a styl (STAV-interier 5).
  96: (data) => {
    const display = data['display'] as DisplaySettings | undefined;
    return display ? { ...data, display: withFurnitureDisplayV97(display) } : data;
  },
  // 97 → 98 (vývojová fáze): strom vrstev H1 – doplní výchozí podkategorie a Anotace (navrh-hladiny-kategorie
  // 4.9: doplnění chybějících výchozích uzlů, ne převod); řez má volitelné `purpose` (chybí = stavební).
  97: (data) => {
    const display = data['display'] as DisplaySettings | undefined;
    return display ? { ...data, display: withLayerTree(display, TREE_PRESETS_V98) } : data;
  },
  // 98 → 99 (vývojová fáze): výkresy V3 – prázdná vlastní razítka `titleBlocks`; 2D kresba smí patřit výkresu
  // nebo razítku, text má volitelné `fit` – nic se nepřevádí.
  98: (data) => ({ ...data, titleBlocks: {} }),
  // 99 → 100 (vývojová fáze, bez převodu – jen verze nastavení zobrazení 15): stav vrstvy Šedá (H1b).
  // Starý projekt si nechá pravidla „stavba šedě“ sad Elektro a Nábytek; nový má šedou ve stavu vrstev.
  99: (data) => {
    const display = data['display'] as DisplaySettings | undefined;
    return display ? { ...data, display: { ...display, schemaVersion: 15 } } : data;
  },
  // 100 → 101 (vývojová fáze, bez převodu): rámeček výkresu `Sheet.frame` a posun razítka `TitleBlock.offset`
  // jsou volitelné – chybí = výchozí rámeček a razítko v rohu.
  100: (data) => data,
  // 101 → 102 (vývojová fáze): nábytek E4e – prázdný seznam `worktops` (pracovní desky); výřezy `cutouts`
  // (i tvar polygon s `points`), poloha úchytky (`handle.orient`, `place`, `side`, `edge`) – nic se nepřevádí.
  101: (data) => withWorktops(data),
  // 102 → 103 (vývojová fáze, bez převodu): nábytek E4a–c – role obkladová deska, zrcadlo a sklo, kování
  // `Cabinet.fittings`, prosklená dvířka `CabinetSpace.glazing`, tabulka rozpětí `shelfSpans` – vše volitelné.
  102: (data) => data,
  // 103 → 104 (vývojová fáze, H1c): doplní uzly stromu Šrafy › Šrafy řezu / Povrchové šrafy / Spárořez (doplnění
  // výchozích uzlů jako 97 → 98) a kořen Úpravy povrchů místo Desky › Podlahy a podhledy (stav z kombinací
  // přejde; místní úpravy pohledů na starém uzlu ve vývojové fázi propadnou). Skryté vypínače spárořezu
  // a povrchových šraf (styl `tileJoints`, hrubá podrobnost, 3D `tileJoints` / `surfacePatterns`) přejdou do
  // stavu vrstev Šrafy › Spárořez / Povrchové šrafy (joint-layers.ts).
  103: (data) => {
    const display = data['display'] as DisplaySettings | undefined;
    if (!display) return data;
    const views3d = (data['views3d'] ?? {}) as Record<string, Parameters<typeof view3dJointStates>[0]>;
    return {
      ...data,
      display: withJointLayers(withFinishLayer(withLayerTree(display, HATCH_TREE_PRESETS))),
      views3d: Object.fromEntries(Object.entries(views3d).map(([k, v]) => [k, view3dJointStates(v)])),
    };
  }, // 104 → 105 (vývojová fáze, bez převodu): dělení ploch D2 – šikmá čára `Divider.dir: 'free'` s body `pts`
  // a vazba čáry na otvor (`from: opening:<id>:left|right|axis`, `sill:<id>`, `head:<id>`); vše nové.
  104: (data) => data,
  // 105 → 106 (vývojová fáze, bez převodu): nábytek I1c – označení předmětu `Item.mark`, zdroj výkazu
  // `furniture` a filtr `roomIds`, vazba popisky `link` – vše volitelné; chybějící označení se dopočítá.
  105: (data) => data,
  // 106 → 107 (vývojová fáze, bez převodu): výkres obkladu VO4 – výřezy odebrané z výkresu
  // `RoomElevation.hidden` (volitelné; chybí = vše viditelné).
  106: (data) => data,
  // 107 → 108 (vývojová fáze, bez převodu): spotřebiče S1–S3 – druh předmětu `appliance`, údaje typu
  // `ItemType.appliance`, IFC třída `IfcElectricAppliance`, vazba na přihrádku `Item.host` (se stálým id
  // přihrádky `host.space` = `CabinetSpace.id`), čelo přihrádky `integrated`; vše nové nebo volitelné.
  107: (data) => data,
  // 108 → 109 (vývojová fáze, bez převodu): řídicí kóty atypu A1 – `CabinetDim.anchors` (odkaz bodu na hranu
  // dílce) a `CabinetDim.locked` (zámek úseku); obojí volitelné.
  108: (data) => data,
  // 109 → 110 (vývojová fáze, bez převodu): atyp A2 – šatní tyče `CabinetSpace.rails` místo `rail` (stará
  // tyč se ztratí) a nezávislá čela `Cabinet.fronts`; obojí volitelné.
  109: (data) => data,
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
};

/**
 * Kroky, které doplňují materiály z dnešních knihoven (úpravy povrchů, střechy, dřevo C24, ocel S235):
 * výsledek bez λ, ρ, c, μ jako v době kroku (otisky revize 03-3); hodnoty doplní krok 76 → 77.
 */
const LIBRARY_STEPS: readonly number[] = [26, 41, 46, 50];

const WITH_PHYSICS: Migrations = {
  ...STEPS,
  ...Object.fromEntries(LIBRARY_STEPS.map((v) => [v, beforePhysics(STEPS[v] as MigrationStep)])),
};

/** Kroky z knihoven dávají materiály bez výchozího povrchu, jako v době kroku (`beforeAppearances`). */
export const PROJECT_MIGRATIONS: Migrations = {
  ...WITH_PHYSICS,
  ...Object.fromEntries(LIBRARY_STEPS.map((v) => [v, beforeAppearances(WITH_PHYSICS[v] as MigrationStep)])),
};
