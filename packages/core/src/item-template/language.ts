// Popis jazyka šablon pro AI (navrh-p2b-sablony 6.2 `itemTemplate.language`, PS5): vzorce, míry, díly,
// tvary, osy, uložení, limity, postup a jeden příklad. Seznamy (funkce, vyhrazená slova, jednotky, tvary,
// uložení, limity) se berou z kódu jádra, ať se popis nerozejde s tím, co jádro umí (Rozhodl Code PS5 7).
import {
  CUT_ROLE,
  ITEM_FUNCTIONS,
  ITEM_MOUNT_KINDS,
  PART_AXES,
  PART_SHAPE_KINDS,
  VOID_ROLE,
} from './custom-types.ts';
import { CUSHION_HELP } from './cushion-types.ts';
import { BUTTON_DIAMONDS } from './example-upholstery.ts';
import { WINGED_BACK } from './example-upholstery-shape.ts';
import { COFFEE_TABLE } from './example.ts';
import { BENT_BRACKET, X_FRAME } from './example-parts.ts';
import { ROUND_STIRRUP } from './example-handles.ts';
import * as L from './formula/limits.ts';
import { AND_WORDS, FUNCTION_NAMES, NOT_WORDS, OR_WORDS, REPEAT_NAMES } from './formula/names.ts';
import { ROUND_SEGMENTS, ROUND_SEGMENTS_RANGE, MAX_TRIANGLES } from '../mesh/index.ts';
import { MEASURE_UNITS } from './measures.ts';
import { DEFAULT_WALL } from './hollow-check.ts';
import { TRIM_HELP } from './trim-types.ts';
import { LOFT_SEGMENTS } from './shapes-loft.ts';
import { CYLINDER_SIDES_RANGE } from './shapes.ts';
import { LOFT_SEGMENTS_RANGE, MAX_SECTIONS } from './validate-loft.ts';
import { MAX_SWEEP_SECTIONS } from './validate-sweep.ts';

/** Co dělá která funkce (klíče = FUNCTION_NAMES; test hlídá úplnost). */
export const FUNCTION_HELP: Readonly<Record<(typeof FUNCTION_NAMES)[number], string>> = {
  if: 'if(podmínka, ano, ne)',
  min: 'min(a, b, …)',
  max: 'max(a, b, …)',
  clamp: 'clamp(x, od, do)',
  round: 'round(x)',
  floor: 'floor(x) dolů',
  ceil: 'ceil(x) nahoru',
  roundto: 'roundTo(x, krok)',
  abs: 'abs(x)',
  sqrt: 'sqrt(x)',
  sin: 'sin(úhel°)',
  cos: 'cos(úhel°)',
  tan: 'tan(úhel°)',
  atan: 'atan(x) → °',
};

/** Tvary dílů: pole a význam (klíče = PART_SHAPE_KINDS). */
const SHAPES: Readonly<Record<(typeof PART_SHAPE_KINDS)[number], string>> = {
  box: '{ kind: "box" } – kvádr dx × dy × dz',
  roundedBox: '{ kind: "roundedBox", r } – kvádr se zaoblenými svislými hranami (r vzorec)',
  cylinder:
    `{ kind: "cylinder", axis, sides } – válec vepsaný do dílu, průměr = kratší příčný rozměr, ` +
    `sides ${CYLINDER_SIDES_RANGE[0]}–${CYLINDER_SIDES_RANGE[1]} (výchozí 24)`,
  extrusion:
    '{ kind: "extrusion", axis, fit, contour } – vytažený obrys; contour { points [[u, v]…], bulges } ' +
    '(body ve vzorcích), { profileId } (profil projektu) nebo { "$sheet": {…} } (obrys z výkresu PDF); ' +
    'fit "stretch" natáhne obrys do dílu, "exact" ho položí v mm (stačí míra v ose)',
  pathProfile:
    '{ kind: "pathProfile", profileId, path [{ x, y, z }…], closed } – profil projektu po dráze od ' +
    'počátku dílu (noha, rám); rozměry dílu se nezadávají',
  revolve:
    '{ kind: "revolve", axis, profile, offset, angle, start, segments, scale, edges } – profil otočený kolem ' +
    'osy (kulaté umyvadlo, mísa, sifon, nožička); bod dílu x, y, z leží NA OSE ve výšce 0, rozměry dílu se ' +
    'nezadávají (kulaté umyvadlo ø D u levé hrany má x = D/2, y = D/2). profile = uzavřený obrys { points ' +
    '[[poloměr, výška]…], bulges }, { profileId } nebo { "$sheet" }: nádoba = obrys stěny a dna i s tloušťkou, ' +
    'poloměr nesmí být záporný, dno začíná na ose (poloměr 0); offset odsadí profil od osy (prstenec), angle ' +
    '1–360° (výchozí 360) od start, scale [a, b] = měřítko kolmo na osu (ovál: [1, "hloubka/šířka"]), ' +
    `segments ${ROUND_SEGMENTS_RANGE.join('–')} dílků kruhu (výchozí ${ROUND_SEGMENTS}, hladké od 16). Ostré ` +
    'zlomy profilu se v pohledu kreslí jako hrany, další (okraj mísy) přidá edges [index bodu profilu…] nebo { at: index, edge } – edge viz loft',
  tube:
    '{ kind: "tube", d, wall, path [{ x, y, z }…], bend, segments } – kruhová trubka průměru d po dráze od ' +
    'počátku dílu (sifon, trubková noha, madlo); wall = tloušťka stěny (bez ní plná tyč), bend = poloměr ohybů ' +
    'v ose (aspoň d/2; bez něj lomy na pokos); rozměry dílu se nezadávají',
  loft:
    '{ kind: "loft", axis, sections [{ at, contour | slope, shift [du, dv], edge, fillet }…], smooth, rimFillet, ' +
    `baseFillet, segments, hollow, shell } – přechod mezi 2–${MAX_SECTIONS} obrysy podél osy (tělo WC, sedátko, mýdlenka): at = výška obrysu ` +
    'na ose (stoupá nebo klesá), contour viz contours (každý obrys smí mít jiný druh i počet bodů), shift posune ' +
    'obrys; smooth true = plynulá křivka přes obrysy (zlom jen u obrysu s edge true), jinak rovné stěny; ' +
    'rimFillet zaoblí hranu posledního obrysu, baseFillet prvního; bod dílu x, y, z = počátek obrysů ve výšce 0, ' +
    `rozměry dílu se nezadávají; segments ${LOFT_SEGMENTS_RANGE.join('–')} bodů obrysu (výchozí ${LOFT_SEGMENTS}). ` +
    'hollow { sections, smooth, rimFillet, bottomFillet, wall, through } = prohlubeň (vana, mísa, dřez): vnitřní ' +
    'obrysy od okraje (první at = at posledního obrysu přechodu) ke dnu, dno menší a posunuté shift (sklon zad ' +
    'vany), bottomFillet zaoblí dno, rimFillet vnitřní hranu okraje (chybí = jako vnější); wall = nejmenší ' +
    `tloušťka stěny a dna (výchozí ${DEFAULT_WALL}), menší je chyba s radou; through true = otvor skrz (sedátko, rám). ` +
    'slope místo contour = předchozí obrys zmenšený tak, aby stěna měla tento sklon ve stupních od roviny obrysu ' +
    '(90 kolmá, 70 se zužuje, 105 rozšiřuje); jedno číslo, nebo [vlevo, vpravo, vzadu, vpředu]. fillet = poloměr ' +
    'zaoblení zlomu u vnitřního obrysu (dno se spádem k výpusti), do limitu obrysů se nepočítá, ne u smooth. ' +
    'shell { wall, open } = skořepina: těleso je duté, stěna má všude tloušťku wall i kolem prohlubně; open "base" ' +
    '= otevřené u prvního obrysu (umyvadlo a vana zespodu), "back" = zezadu (závěsné WC, jen osa z; u osy y je zadní strana první obrys = "base"). ' +
    'Rohová vana: vnější obrys z bodů nebo $sheet, vnitřní { offset, by }. Dvojdřez = dva díly vedle sebe. ' +
    'edge u obrysu: chybí = hrana, jen když je zlom ostrý; true = v půdorysu a pohledu vždy, ve 3D jen tam, kde se ' +
    'povrch opravdu láme (zaoblené dno a spáry dílů téhož materiálu 3D samo vynechá); "always" = vždy i ve 3D; false = nikde',
  sweep:
    '{ kind: "sweep", path [{ x, y, z }…], curve | bend, sections [{ at, contour, shift [du, dv], turn, edge }…], ' +
    `up, smooth, startFillet, endFillet, segments } – 1–${MAX_SWEEP_SECTIONS} obrysů vedených po dráze (područka, ucho ` +
    'křesla, zahnutá noha, madlo proměnného průřezu); dráha od počátku dílu, rozměry dílu se nezadávají. curve true = ' +
    'plynulá křivka všemi body, jinak lomená dráha s poloměrem ohybů bend, bez něj na pokos. at = pořadí bodu dráhy od 0 ' +
    '(1.5 = v půlce druhého úseku), před prvním a za posledním obrysem se průřez nemění; jediný obrys at nepotřebuje. ' +
    'Obrys leží kolmo na dráhu: při pohledu PO SMĚRU dráhy u doprava, v nahoru (dráha svisle vzhůru: u = +x, v = ' +
    'dozadu −y). Obrys se po dráze jen naklání, nekroutí; up x|-x|y|-y|z|-z = osa v míří všude tímto směrem (dráha s ním ' +
    'nesmí být rovnoběžná). turn = natočení obrysu kolem dráhy ve stupních proti směru hodin. smooth true = plynulý ' +
    'průběh mezi obrysy. startFillet a endFillet zaoblí hranu čel. Ohyb ostřejší, než kam obrys sahá dovnitř, je chyba ' +
    's největším možným obrysem',
  trim: TRIM_HELP,
  cushion: CUSHION_HELP,
};

/** Obrysy (vytažení, profil rotace, přechod) – klíče funkcí z contour-functions.ts. */
const CONTOURS = [
  '{ points [[u, v]…], bulges } – body ve vzorcích, bulges = vyboulení hran (tan čtvrtiny úhlu oblouku)',
  '{ profileId } – profil projektu; { "$sheet": {…} } – obrys z výkresu PDF',
  '{ roundRect: [šířka, hloubka, r] } – zaoblený obdélník, STŘED v počátku; čtvrtá hodnota = r předních rohů',
  '{ ellipse: [šířka, hloubka] } – elipsa, střed v počátku',
  '{ superellipse: [šířka, hloubka, n] } – mezi elipsou (n = 2) a obdélníkem (n = 4–6 „polštář“), střed v počátku',
  '{ dShape: [šířka, hloubka, boky] } – „D“: rovná záda na v = 0 (střed v počátku), rovné boky dané délky a ' +
    'oblý předek do v = hloubka; čtvrtá hodnota = exponent předku (2 půlelipsa, 2,5–3 hranatější). WC, sedátko',
  '{ offset: obrys, by } – obrys odsazený o by dovnitř (záporné ven), rohy zůstanou ostré',
];

/** Vzorce: zápis, spojky, funkce, opakování, jména. */
function formulasPart() {
  return {
    syntax:
      'čísla s desetinnou tečkou, jména měr a vztahů, + - * / ^ ( ), unární minus; porovnání < <= > >= = ' +
      '<> (i == != ≤ ≥); výsledek ano/ne = 1 / 0; porovnání se neřetězí (1 < x a x < 3); text v uvozovkách ' +
      'jen pro míry s volbami; úhly ve stupních; pi',
    and: AND_WORDS,
    or: OR_WORDS,
    not: NOT_WORDS,
    functions: FUNCTION_NAMES.map((f) => FUNCTION_HELP[f]),
    repeat: `v dílu s repeat jsou navíc ${REPEAT_NAMES.join(' (pořadí kopie 0…n−1) a ')} (počet kopií)`,
    names:
      'jména měr česky bez mezer (písmena, číslice, _), nesmí být funkce ani spojka; překlep vrátí ' +
      'chybu s cestou a návrhem („parts[0].dz: neznámá míra „tloustka“ – myslel jste „tloušťka“?“)',
  };
}

/** Definice šablony: horní pole, míry, vztahy, kontroly, role, díly. */
function definitionPart() {
  return {
    top:
      'name, markPrefix (předpona označení, ST → ST1), function, mounts (první = výchozí), seating, takes, params, ' +
      'derived, checks, roles, parts',
    functions: ITEM_FUNCTIONS,
    mounts: ITEM_MOUNT_KINDS,
    seating:
      '{ kinds, above, maxAbove, rim } – osazení do desky nábytku (jen s mounts faceTop; předmět s dílem „výřez“ ' +
      'v desce ho má mít). kinds = povolené volby, první výchozí: top = stojí na desce, vyřízne se jen díl výřez; ' +
      'recessed = zapuštěné, above = kolik mm okraje zůstane nad deskou (vzorec; bez něj podle dílu „výřez“, jinak 0), maxAbove = nejvíc; ' +
      'under = okraj pod deskou, otvor podle vnitřku mísy. Otvor se u recessed a under počítá z tvaru dílů. rim = ' +
      'výška okraje, když nad ním ještě něco je (baterie). Příklad: { kinds: ["top", "recessed", "under"], above: 20 }',
    params:
      `{ key, label, unit, default, min, max, step, options }; unit ${MEASURE_UNITS.join(' | ')}; hodnota ` +
      'mimo rozsah se ořízne a nahlásí; options = volby (text), default jedna z nich',
    derived: '{ key, formula } – odvozená hodnota (vztah), smí použít míry i jiné vztahy (bez kruhu)',
    checks: '{ formula, message } – musí platit (ano); jinak kus neprojde a hlásí message',
    roles: '{ key, label } – role materiálu (top, frame, seat…); materiál určuje typ',
    parts:
      '{ id, name, role, shape, x, y, z, dx, dy, dz, when, repeat { count, dx, dy, dz }, mirror x|y, from, join }; ' +
      `role „${CUT_ROLE}“ = díl se nekreslí a vyřízne otvor v hostiteli (box, válec a obrys s osou z); ` +
      `role „${VOID_ROLE}“ = díl libovolného tvaru se nekreslí a odečte se z ostatních dílů předmětu (otvor ` +
      'baterie, přepad, výpust, kapsa); from [id dílů] ho omezí jen na některé. Aby otvor prošel skrz, nech díl ' +
      'přesahovat povrch aspoň o 1 mm. join { to: id dílu, radius } = díl splyne s dílem to v jedno těleso ' +
      '(materiál má díl to) a spoj se zaoblí poloměrem radius (vzorec, 0 = ostrý spoj): ucho křesla s područkou, ' +
      'noha s rámem. Díly se musí prolínat, zaoblený spoj nemá čáru; víc dílů slučuj do jednoho hlavního. Příliš ' +
      'velký poloměr je chyba s největším možným',
  };
}

/** Vlastní úchytka čela skříně (KOV): uložení, osy a postup. */
const FRONT_HANDLE = {
  mounts: 'mounts ["front"] (jediné uložení) a function "hardware"; kus se nevkládá (item.place = chyba)',
  axes:
    'x = šířka úchytky, y = délka po čele (u svislého madla nahoru), z = odstup od líce čela ven (z = 0 ' +
    'leží na čele); střed obálky x / y sedí na místě úchytky; vodorovné madlo program otočí o 90°',
  workflow:
    'ai_batch begin → itemTemplate.create { definition } → itemType.create { template: id } → ' +
    'cabinet.setSpace { handle: { typeId } } (nebo cabinet.setFront) → poloha cabinet.setHandle ' +
    '(orient, place, side, edge) → commit; tvar madla změní itemTemplate.update u všech čel',
  example: ROUND_STIRRUP,
};

/** Podnož stolu a podpěra police (STAV-tvary-3d D): uložení, osy, převzaté míry a postup. */
const FURNITURE_PARTS = {
  mounts:
    'mounts ["tableBase"] = podnož stolu, skříně nebo lavice, ["leg"] = jedna noha (program ji rozmístí a zrcadlí), ["shelfSupport"] = podpěra (konzole) police, ["upholstery"] = čalounění ' +
    'desky; jediné uložení, function ' +
    '"hardware"; kus se nevkládá (item.place = chyba)',
  takes:
    'takes { width, depth, height } = klíče měr, které díl převezme od nábytku: podnož šířku, hloubku a výšku pod ' +
    'desku, podpěra jen depth (vyložení); vynechaná strana drží míru šablony (pevná výška podnože určí výšku ' +
    'stolu). Bez takes se berou míry pojmenované šířka, hloubka / vyložení, výška. count 2 = na stůl patří dvě. Čalounění ' +
    'převezme šířku a výšku plochy desky; depth = míra tloušťky pěny, kterou jde u kusu změnit, jinak drží svou',
  axes:
    'Noha (leg) = levá přední: x od vnějšího boku dovnitř, y od středu k přednímu kraji, z od podlahy; převezme ' +
    'jen výšku, vršek obálky dosedne pod desku nebo dno, pravé a zadní nohy jsou zrcadla. Ostatní: x podél stolu / police, y od zad dopředu, z nahoru; vršek obálky dosedne pod desku nebo polici, zadní ' +
    'rovina podpěry (y = 0) na stěnu nebo záda. Převzaté míry musí být skutečné rozměry obálky. ' +
    'Čalounění: x po šířce plochy, z nahoru po ploše, y od desky ven – zadní rovina (y = 0) leží na desce, měkký tvar ' +
    'cushion má proto axis y. Čalouněním smí být kterýkoli tvar a víc dílů (kvádr, obrys, přechod, rotace, trubka, ' +
    'odečtení, skořepina, cushion), když vzory nestačí: potah se spočítá z viditelného povrchu, pěna z objemu; díl ' +
    's materiálem dřevo, kov nebo sklo je rám. Míra mimo takes je pevná a tvar pak sedí na středu pole; tvar smí plochu přesahovat (oblouk nad deskou, křídla)',
  workflow:
    'cabinet.partTemplates (hotové a vzorové díly) → jinak ai_batch begin → itemTemplate.create { definition } → ' +
    'cabinet.setTable { basePart: { template }, baseCount } nebo cabinet.addFitting { kind: "bracket", host, part: ' +
    '{ template } } (čalounění kind "upholstery", host = dílec, side, inset, cols, rows) → commit; tvar změní itemTemplate.update všude',
  exampleBase: X_FRAME,
  exampleSupport: BENT_BRACKET,
  exampleUpholstery: BUTTON_DIAMONDS,
  exampleUpholsteryShape: WINGED_BACK,
};

/** Popis jazyka pro AI – výsledek dotazu itemTemplate.language. */
export function templateLanguage() {
  return {
    purpose:
      'Vlastní předmět (kus nábytku, doplněk) jako data: míry s rozsahy, vztahy, kontroly a díly, jejichž ' +
      'poloha a rozměry jsou vzorce. Šablona → typ → kus; kus mění jen čísla měr.',
    formulas: formulasPart(),
    definition: definitionPart(),
    axes:
      'x po šířce od levé hrany, y od zadní hrany k čelu, z od podlahy (u uložení na líc od líce); ' +
      'x, y, z dílu = levý zadní dolní roh; mm. Obrys v rovině kolmé na osu: z → [x, y], y → [x, z], x → [y, z]',
    axesList: PART_AXES,
    shapes: PART_SHAPE_KINDS.map((k) => SHAPES[k]),
    contours: CONTOURS,
    sheet:
      'Obrys z výkresu PDF: contour = { "$sheet": { sheet, region, outline | at, frame } } (čísla z pdf_open ' +
      'a pdf_outlines); most dosadí body v mm, šablona je uloží – na PDF pak nezávisí. Osa z = půdorys: čelo ' +
      'kusu je dole na listu. Pro přesný tvar fit "exact"; otvory obrysu se ve vytažení nevynechávají.',
    limits: {
      formulaLength: L.MAX_FORMULA_LENGTH,
      formulaDepth: L.MAX_FORMULA_DEPTH,
      params: L.MAX_PARAMS,
      derived: L.MAX_DERIVED,
      parts: L.MAX_PARTS,
      repeat: L.MAX_REPEAT,
      solids: L.MAX_SOLIDS,
      triangles: MAX_TRIANGLES,
    },
    workflow: [
      'itemTemplate.language (tento popis); podobnou šablonu projektu najde item.templates a itemTemplate.get',
      'itemTemplate.evaluate { definition } – čísla dílů, obálka, issues s cestou; nic neukládá',
      'itemTemplate.flex { definition } – zkouška rozsahů (min / výchozí / max); oprav, co se láme',
      'ai_batch begin → itemTemplate.create { definition } → item.place { template: id, storeyId, point } → commit',
      'app_capture (v programu) nebo drawing_render – zkontroluj tvar; míry kusu mění item.update { itemId, params }',
      'nejvýš tři kola oprav, pak stav předej uživateli; z fotky míry nevymýšlej – zeptej se',
    ],
    example: COFFEE_TABLE,
    frontHandle: FRONT_HANDLE,
    furnitureParts: FURNITURE_PARTS,
  };
}
