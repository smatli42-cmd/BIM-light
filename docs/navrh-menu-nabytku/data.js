/* Seznam funkcí nábytku: co je v panelu, kde to leží a co se stane po kliknutí.
   Funkce: [název, poznámka, nástroj na ploše]. Nástroj: v h kratka deska cast tyc tyc2 tycV zdvoj celo:* kus:* – jinak jen místo. */
const F = {
  pricka: ['Příčka', '', 'v'], policeP: ['Pevná police', '', 'h'], kratka: ['Příčka pod polici', '', 'kratka'],
  vice: ['Víc naráz', 'počet stejných', 'v3'], srovnat: ['Srovnat na stejné', '', '!Přihrádky mají stejnou šířku.'], sloucit: ['Sloučit přihrádky', '', '!Klikněte na příčku nebo polici, která má zmizet.'],
  policeN: ['Nastavi­telná police', '', 'h'], policeCast: ['Police v části šířky', '', 'cast'], policeV: ['Výsuvná police', '', 'h'],
  policeL: ['Deska vlevo', '', 'deskaL'], policePr: ['Deska vpravo', '', 'deskaP'], policeObe: ['Deska na obě strany', '', 'deskaO'],
  deskaPl: ['Deska k ploše', '', 'deska'],
  tyc: ['Šatní tyč', 'pevná', 'tyc'], tyc2: ['Dvě tyče nad sebou', '', 'tyc2'], tycV: ['Výsuvná tyč', '', 'tycV'],
  zdvojit: ['Zdvojená příčka', '', 'zdvoj'],
  dvL: ['Dvířka, pant vlevo', '', 'celo:L'], dvP: ['Dvířka, pant vpravo', '', 'celo:P'], dvPar: ['Pár dvířek', '', 'celo:PAR'],
  vyklop: ['Výklop nahoru', '', 'celo:N'], sklop: ['Sklopná dvířka', '', 'celo:D'], posuvne: ['Posuvné dveře', '', '>posuvne'],
  posMezi: ['Mezi boky', '', '='], posPred: ['Před korpusem', '', '='], posDeska: ['Deska', '', '='], posZrc: ['Zrcadlo', '', '='], posSklo: ['Sklo', '', '='],
  zasuvky: ['Zásuvky stejné', '', 'celo:Z'], zasNest: ['Zásuvky různé', 'výšky zvlášť', 'celo:ZN'], vypln: ['Pevná výplň', '', 'celo:V'],
  otevrena: ['Otevřená', 'bez čela', 'celo:0'], jenDv: ['Rozdělit jen dvířka', '', 'celo:2'], nezavis: ['Čelo nezávislé', 'na přihrádkách', '!Čela se teď dělí nezávisle na vnitřku.'], integr: ['Čelo na spotřebič', '', 'celo:V'],
  pantN: ['Naložená', '', '='], pantP: ['Polonaložená', '', '='], pantV: ['Vložená', '', '='],
  st_hladke: ['Hladké', '', '='], st_ramova: ['Rámové', 'spoj na pokos', '='], st_cep: ['Rámové', 'spoj na čep', '='], st_sklo: ['Se sklem', '', '='], st_lamely: ['S lamelami', '', '='], st_celosklo: ['Celo­skleněné', '', '='],
  uch_madlo: ['Madlo', '', '='], uch_knoflik: ['Knoflík', '', '='], uch_lista: ['Lišta v hraně', '', '='], uch_tlacny: ['Na zatlačení', '', '='], uch_bez: ['Bez úchytky', '', '='], uch_tremen: ['Třmen', 'můj díl z AI', '='], uch_knopek: ['Knoflík mosaz', 'můj díl z AI', '='],
  volna: ['Volná deska', '', 'h'], rozdelit: ['Rozdělit desku', '', '.'], vyrez: ['Otvor nebo výřez', '', '.'], vyrezT: ['Výřez podle předmětu', '', '.'], obrys: ['Vlastní obrys', '', '.'],
  hrana: ['Profil hrany', '', '.'], ohyb: ['Ohýbaná deska', '', '.'], lamely: ['Latě a lamely', '', '.'], listaK: ['Profil kolem', 'sokl, římsa', '!Profil obejde korpus po vybraných hranách.'], listaD: ['Profil po dráze', 'dráhu nakreslíte', '.'], trojuh: ['Trojúhel­níková podpěra', '', '.'],
  ca_hladke: ['Hladké', '', '='], ca_lem: ['Hladké s lemem', '', '='], ca_svisle: ['Svislé kanály', '', '='], ca_vodorovne: ['Vodorovné kanály', '', '='], ca_ctverce: ['Prošité čtverce', '', '='], ca_kosoctverce: ['Koso­čtverce', 's knoflíky', '='], ca_usak: ['Ušák', 'můj díl z AI', '='],
  calDeska: ['Celá deska', 'bok, dvířka, sedák', '='], calPanel: ['Panel', 'kus s vlastní mírou', '='], sedakMezi: ['Sedák mezi skříně', '', 'mezi'], operakMezi: ['Opěrák mezi skříně', '', 'mezi'], panelZed: ['Panel na stěnu', '', '='], panel: ['Čalouněný panel', '', 'ai'],
  konzole: ['Konzole L', '', '.'], konzoleV: ['Ohýbaná konzole', '', '.'], trny: ['Skryté trny', '', '.'], hacky: ['Háčky', '', '.'], vesLista: ['Věšáková lišta', '', '.'], zrcadlo: ['Zrcadlo', '', '.'], policka: ['Polička na desce', '', '.'],
  led: ['LED pásek', '', '.'], pruchodka: ['Kabelová průchodka', 'ø 60', '.'], blokZas: ['Blok zásuvek', 'do desky', '.'], zasBok: ['El. zásuvka v boku', '', '.'], zlab: ['Kabelový žlab', '', '.'], zasPod: ['Zásuvka pod desku', '500 × 400', '.'], predmet: ['Předmět', 'z knihovny i z AI', '.'],
  trouba: ['Trouba', '', '.'], mikro: ['Mikrovlnka', '', '.'], kompakt: ['Kompaktní trouba', '', '.'], ohrev: ['Zásuvka na ohřev', '', '.'], kavovar: ['Kávovar', '', '.'], mycka: ['Myčka', '', '.'], lednice: ['Lednice', '', '.'], varna: ['Varná deska', '', '.'], drez: ['Dřez', '', '.'], umyvadlo: ['Umyvadlo', '', '.'], digestor: ['Digestoř', '', '.'],
  podAi: ['Podnož z AI', 'místo soklu', '='],
  uchSvis: ['U boku', '', '='], uchNah: ['Nahoře', '', '='], uchStr: ['Střed', '', '='], uchDol: ['Dole', '', '='],
  sokl0: ['Bez soklu', '', '='], soklZ: ['Ustoupený', '', '='], soklP: ['Lícující', '', '='], soklN: ['Nožky s krycí lištou', '', '='], soklProf: ['Profilovaný', 'profil kolem', '='], nozky: ['Viditelné nožky', '', '='], kolecka: ['Kolečka', '', '='], nohySoustr: ['Soustru­žené nohy', 'můj díl z AI', '='],
  listaL: ['Lišta vlevo', '', '='], listaP: ['Lišta vpravo', '', '='], listaN: ['Lišta nahoře', '', '='], listyV: ['Dotáhnout ke stěnám', 'všechny strany', '='],
  sikmina: ['Podle střechy', '', '='], sikRuc: ['Ruční šikmina', '', '='], zaklop: ['Zaklopit deskou', '', '='],
  podX: ['Podnož X', '', 'ai'], podL: ['Podnož licho­běžník', '', 'ai'], podT: ['Trubka ohýbaná', '', 'ai'], nohaS: ['Soustru­žená noha', '', 'ai'], rozeta: ['Rozeta', '', 'ai'], rimsa: ['Římsa', '', 'ai'],
  uch_t: ['Úchytka třmen', '', 'ai'], uch_k: ['Knoflík mosaz', '', 'ai'], ca_u: ['Čalounění ušák', '', 'ai'], kon_v: ['Ohýbaná konzole', '', 'ai'],
  pod_frame: ['Rám z profilu', '', '='], pod_legs: ['Čtyři nohy', '', '='], pod_pedestal: ['Centrální noha', '', '='], pod_x: ['Rám X', '', '='], pod_lich: ['Licho­běžník', '', '='], pod_tubka: ['Trubka ohýbaná', 'můj díl z AI', '='],
  top_rect: ['Obdélník', '', '='], top_round: ['Kruh', '', '='], top_zaob: ['Zaoblené rohy', '', '='], top_vlastni: ['Vlastní obrys', 'v Editoru 2D', '='],
  pr_4040: ['Jekl 40 × 40', '', '='], pr_6030: ['Jekl 60 × 30', '', '='], pr_80: ['Trubka ø 80', '', '='],
  pr_dalsi: ['Jiný…', '', '='],
  sKryci: ['Krycí deska', '', '.'], sSokl: ['Společný sokl', '', '.'], sBok: ['Krycí bok', '', '.'], sZada: ['Krycí záda', '', '.'], sLista: ['Světelná lišta', '', '.'], sedak: ['Čalouněný sedák', '', '.'], operak: ['Čalouněný opěrák', '', '.'], vlastniS: ['Vlastní deska', '', '.'],
  pridatKus: ['Nová skříňka', 'do řady', '.'], sloucitS: ['Připojit sestavu', '', '.'], existS: ['Skříň z půdorysu', '', '.'],
  pracDeska: ['Pracovní deska', '', '.'], presah: ['Přesahy', '', '>presah'], deskaRoh: ['Rohy desky', 'rádius, zkosení', '.'], spojP: ['Spoj na pokos', '', '='], spojT: ['Spoj na tupo', '', '='], spojR: ['Spoj v řadě', '', '='],
};
const PICOF = { deskaPl: 'policeObe', uch_t: 'uch_tremen', uch_k: 'uch_knopek', ca_u: 'ca_usak', kon_v: 'konzoleV', pod_x: 'podX', pod_lich: 'podL', pod_tubka: 'podT', vlastniS: 'volna', existS: 'd_dvirka' };

/* Skupiny: [název, obrázek, souhrn, [[nadpis, ids, volba?]], pole pod dlaždicemi] */
const G = {
  vnitrek: ['Vnitřek', 'vnitrek', 'příčky, police, tyče', [['Rozdělit', 'pricka policeP kratka vice srovnat sloucit'], ['Police', 'policeN policeCast policeV'], ['Šatní tyče', 'tyc tyc2 tycV']]],
  cela: ['Čela', 'cela', 'dvířka, výklop, zásuvky', [['Dvířka a výklopy', 'dvL dvP dvPar vyklop sklop posuvne'], ['Zásuvky a výplně', 'zasuvky zasNest vypln otevrena jenDv nezavis']]],
  vzhled: ['Vzhled čel', 'vzhled', 'styl, sklo, lamely', [['Styl', 'st_hladke st_ramova st_cep st_sklo st_lamely st_celosklo', 'styl'], ['Usazení na korpusu', 'pantN pantP pantV', 'pant']], 'styl'],
  uchytky: ['Úchytky', 'uch_madlo', 'druh a poloha', [['Druh', 'uch_madlo uch_knoflik uch_lista uch_tlacny uch_bez uch_tremen uch_knopek', 'uchytka'], ['Kde na čele', 'uchSvis uchNah uchStr uchDol', 'uchP']], 'uchytka'],
  desky: ['Desky a tvary', 'desky', 'deska k ploše, výřez, ohyb', [['Přidat desku', 'deskaPl volna zdvojit ohyb lamely trojuh'], ['Upravit desku', 'vyrez vyrezT rozdelit obrys hrana listaD']]],
  calouneni: ['Čalounění', 'calouneni', 'sedák, opěrák, dvířka', [['Vzor – pak ukažte plochu', 'ca_hladke ca_lem ca_svisle ca_vodorovne ca_ctverce ca_kosoctverce ca_usak', 'vzor'], ['Co čalounit', 'calDeska calPanel', 'calKam'], ['Mezi skříně a na stěnu', 'sedakMezi operakMezi panelZed']], 'kamCal'],
  kovani: ['Doplňky', 'kovani', 'konzole, LED, háčky', [['Na desku zespodu', 'konzole konzoleV trny led zlab zasPod'], ['Na čelo a bok', 'hacky vesLista zrcadlo policka zasBok'], ['Na desku shora', 'pruchodka blokZas predmet']]],
  vestavby: ['Vestavby', 'trouba', 'spotřebiče, dřez', [['Do přihrádky', 'trouba mikro kompakt ohrev kavovar lednice mycka integr'], ['Pracovní deska a na ni', 'pracDeska varna drez umyvadlo digestor']]],
  sokl: ['Sokl a nohy', 'soklN', 'sokl, nožky, kolečka', [['Spodek skříně', 'sokl0 soklZ soklP soklN soklProf nozky kolecka nohySoustr podAi', 'sokl']], 'sokl'],
  listy: ['Lišty a šikmina', 'listyV', 'dolištování, střecha', [['Dolištování a profil kolem', 'listaL listaP listaN listyV listaK', 'lista'], ['Šikmina', 'sikmina sikRuc zaklop', 'sikmina']], 'listy'],
  aidily: ['Díly z AI', 'dilAi', 'podnož, noha, ozdoba'],
  sablony: ['Šablony a atypy', 'd_atyp', 'začít z hotového'],
  posuvne: ['Posuvné dveře', 'posuvne', '', [['Montáž', 'posMezi posPred', 'posM'], ['Výplň křídla', 'posDeska posZrc posSklo', 'posV']], 'posuvne'],
  // stůl
  deskaSt: ['Deska stolu', 'top_rect', 'tvar, rohy, hrana', [['Tvar desky', 'top_rect top_round top_zaob top_vlastni', 'top'], ['Úpravy', 'hrana vyrez vyrezT']], 'deskaSt'],
  podnoz: ['Podnož', 'pod_frame', 'druh a profil', [['Druh', 'pod_frame pod_legs pod_pedestal pod_x pod_lich pod_tubka', 'podnoz'], ['Profil', 'pr_4040 pr_6030 pr_80 pr_dalsi', 'profil']], 'podnoz'],
  doplnky: ['Doplňky desky', 'zasPod', 'zásuvka, průchodka', [['Klikněte do desky stolu', 'pruchodka blokZas zasPod zlab led predmet']]],
  // sestava
  kusy: ['Kusy', 'pridatKus', 'přidat skříňku', [['Přidat', 'pridatKus existS sloucitS']], 'kusy'],
  spolecne: ['Společné díly', 'sKryci', '', [['Ukažte první a poslední kus', 'sKryci sSokl sBok sZada sLista sedak operak vlastniS'], ['Do mezery mezi kusy', 'sedakMezi operakMezi']]],
  pracdeska: ['Pracovní deska', 'pracDeska', 'rohy, spoje, výřezy', [['Deska', 'pracDeska presah deskaRoh vyrez'], ['Spoj v rohu', 'spojP spojT spojR', 'spoj']], 'presah'],
};
const KATALOG = {
  skrin: 'vnitrek cela vzhled uchytky desky calouneni kovani vestavby sokl listy aidily sablony',
  stul: 'deskaSt podnoz doplnky calouneni desky aidily',
  sestava: 'kusy spolecne pracdeska sokl vestavby vzhled uchytky calouneni aidily',
};
const NASTAV = {
  skrin: [['Materiály', 'materialy', 'korpus dub, čela bílá, sokl dub', 'materialy'], ['Označení a poloha', 'oznaceni', 'S01, ve stěně vlevo', 'poloha'], ['Kóty a výkres', 'kota', 'kóty, řezy, legenda dílců', 'vykres'], ['Výpisy', 'vypis', '23 dílců, kování', 'vypisy'], ['Zámky a smazané díly', 'zamek', '1 zamčený, 0 smazaných', 'zamky'], ['Uložit do knihovny', 'ulozit', 'Moje atypy', 'ulozit']],
  stul: [['Materiály', 'materialy', 'deska dub, podnož černý lak', 'materialy'], ['Označení a poloha', 'oznaceni', 'N02, volně v místnosti', 'poloha'], ['Kóty a výkres', 'kota', 'kóty, řezy, legenda dílců', 'vykres'], ['Výpisy', 'vypis', '6 dílců, kování', 'vypisy'], ['Uložit do knihovny', 'ulozit', 'Moje atypy', 'ulozit']],
  sestava: [['Materiály', 'materialy', 'společné pro všechny kusy', 'materialy'], ['Označení a poloha', 'oznaceni', 'K01, podél stěny', 'poloha'], ['Kóty a výkres', 'vykres', 'výkres atypu, kóty', 'vykres'], ['Výpisy', 'vypis', 'spotřebiče, dílce, kování', 'vypisy'], ['Uložit do knihovny', 'ulozit', 'celá sestava', 'ulozit']],
};
/* Vybraná věc: co na ni jde přidat (přednost má tahle nabídka, zbytek je pod ní) */
const VYBER = {
  prihradka: ['Do přihrádky', 'pricka policeP policeN policeCast policeV vice tyc tyc2 tycV', 'cela vestavby kovani'],
  pricka: ['K příčce', 'policeL policePr policeObe policeCast zdvojit rozdelit vyrez hrana obrys', 'calouneni kovani aidily'],
  police: ['K polici', 'kratka tyc led konzole trny vyrez hrana rozdelit obrys', 'calouneni kovani aidily'],
  bok: ['K boku', 'deskaPl vyrez zasBok hacky vesLista zrcadlo listaK hrana obrys', 'calouneni kovani aidily'],
  tyc: ['K tyči', 'tyc2 policeP'],
  calouneni: ['K čalounění', 'sedak operak'],
  panel: ['K panelu', 'calPanel panelZed sedakMezi operakMezi'], mezi: ['Do mezery', 'sedakMezi operakMezi calPanel panelZed'],
  dil: ['K dílu', ''], celo: ['Na čelo', 'jenDv st_ramova st_sklo hacky zrcadlo vesLista', 'uchytky calouneni aidily'],
  podnozS: ['K podnoži', 'zlab', 'aidily'], deskaS: ['Na desku', 'pruchodka blokZas zasPod zlab led predmet vyrez hrana', 'calouneni'],
  spolecny: ['Vedle dílu', 'sKryci sSokl sBok sZada sLista'],
  kus: ['Ke skříňce', 'pridatKus pracDeska sBok', 'vestavby'],
};
const DRUHY = [
  ['Skříně', [['d_prazdny', 'Prázdný korpus', ''], ['d_satni', 'Šatní', 'tyč a police'], ['d_dvirka', 'S dvířky', ''], ['d_vestavna', 'S posuv­nými dveřmi', ''], ['d_komoda', 'Komoda', 'zásuvky'], ['d_podkrovi', 'Podkrovní', 'pod šikminu'], ['d_regal', 'Regál', 'bez zad'], ['d_kuchS', 'Kuchyňská spodní', ''], ['d_drez', 'Pod dřez', ''], ['d_kuchH', 'Kuchyňská horní', '']]],
  ['Stoly', [['d_stul', 'Pracovní', 'rám z jeklu'], ['d_stulJ', 'Jídelní', 'čtyři nohy'], ['d_stulK', 'Kulatý', 'centrální noha'], ['d_stolek', 'Konfe­renční', '']]],
  ['Sezení, pulty', [['d_lavice', 'Lavice', 'sedák a opěrák'], ['d_zidle', 'Židle', 'a křesla'], ['d_pult', 'Recepční pult', 'se zvýšenou deskou'], ['d_deska', 'Volná deska', 'na podpěrách'], ['d_policeK', 'Police na konzolích', ''], ['d_policeP', 'Police plovoucí', 'skryté trny'], ['d_satniD', 'Šatní deska', 'na stěnu']]],
  ['Sestavy', [['d_sestava', 'Kuchyňská linka', ''], ['d_satni', 'Šatní stěna', 'víc skříní v řadě'], ['d_atyp', 'Moje atypy', 'uložené kusy'], ['d_predmety', 'Předměty', 'lampa, rostlina…']]],
];
const DILY = [
  ['rozeta', 'ozdoba', 160, 160, 12], ['rimsa', 'ozdoba', 1800, 90, 60], ['uch_t', 'úchytka', 24, 190, 32], ['uch_k', 'úchytka', 32, 24, 26], ['nohaS', 'noha', 60, 150, 60],
  ['podX', 'podnož', 1300, 710, 600], ['podL', 'podnož', 1400, 710, 640], ['podT', 'podnož', 1200, 710, 620], ['ca_u', 'čalounění', 700, 900, 160], ['kon_v', 'podpěra', 25, 180, 200],
];
/* Desky, na které jde položit díl z AI: [název, šířka, výška v mm, strany]. dvere = obě křídla skříně. */
const NOSIC = {
  dvere: ['Dvířka', 890, 2010, ['Vnější', 'Vnitřní']], bokL: ['Levý bok', 600, 2250, ['Vnější', 'Vnitřní']], bokP: ['Pravý bok', 600, 2250, ['Vnější', 'Vnitřní']],
  p1: ['Příčka 1', 560, 2134, ['Levá', 'Pravá']], strop: ['Strop', 1764, 560, ['Horní', 'Spodní']], dno: ['Dno', 1764, 560, ['Spodní', 'Horní']],
  stul: ['Deska stolu', 1600, 800, ['Horní', 'Spodní']], operak: ['Opěrák lavice', 1520, 660, ['Přední', 'Zadní']],
  zada: ['Záda', 1764, 2134, ['Vnitřní', 'Vnější']], police: ['Pevná police', 650, 560, ['Horní', 'Spodní']],
  k2bokL: ['Levý bok', 450, 900, ['Vnější', 'Vnitřní']], k2bokP: ['Pravý bok', 450, 900, ['Vnější', 'Vnitřní']], k2horni: ['Horní deska', 1000, 450, ['Horní', 'Spodní']], zed: ['Stěna', 3000, 2600, ['Líc']],
};
/* Čalouněný panel jde na kterýkoli kus: [název kusu, jeho desky]. Které kusy jsou po ruce, záleží na tom, odkud se přišlo. */
const PKUSY = {
  s01: ['Šatní skříň S01', ['bokL', 'bokP', 'p1', 'dvere', 'zada', 'police', 'strop', 'dno']], s02: ['Komoda S02', ['k2bokL', 'k2bokP', 'k2horni']],
  stul: ['Pracovní stůl N02', ['stul']], lava: ['Lavice N05', ['operak']], zed: ['Stěna místnosti', ['zed']],
};
KATALOG.mezera = KATALOG.sestava; NASTAV.mezera = NASTAV.sestava;
