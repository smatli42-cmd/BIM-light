# STAV – jednotný předmět (model + uložení + funkce)

Návrh: `docs/navrh-jednotny-predmet.md`. Navazuje P2b vlastní šablony (`docs/STAV-p2b.md`).

## Stav

- 2026-12-18: **návrh schválen** uživatelem („souhlasím, je to velký krok, že se to sjednotí“). Rozhodl Code
  1–18 (návrh kap. 8) potvrzené.
- Pořadí (odpověď na otázku kap. 10, „Nejdřív převést dnešní věci na jednotný předmět, pak ostatní“):
  **J1 → J2 → J3**, pak **P2b PS2** (s J6), pak zbytek (J4, J5, PS3–PS8, J8 po PS4, J7 a P5 později).
- Okna, dveře a otvory ve stěnách, deskách a střechách se nemění (základ 19) – v návrhu jsou jen pro srovnání.
- J3 a J5 začnou až po sloučení oprav skříní a posuvných dveří (`cabinet/accessories.ts`, `cabinet/handles.ts`).

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| J1 | uložení jako data (`Item.mount`, `followMounts`, `faceFrame`) | **schváleno 2026-12-18**, zapnuto natrvalo |
| J2 | výřez z modelu (role dílu výřez, dřez a varná deska) | – |
| J3 | doplňky stolu jako předměty | – |
| J4 | funkce jako data (IFC, výkaz, elektro značka) | – |
| J5 | úchytky z modelu | – |
| J6 | do P2b PS2 | – |
| J7, J8 | kování na dílci; značky po pohledech, štafáž, zařizovací předměty | – |

## J1 – akceptační list (testy `item/mount.test.ts`, scénář `ai/scenario-predmet.test.ts`)

1. Mikrovlnka s `mount { kind: 'face' }` nad pracovní deskou → uložení na horním líci desky, výška = horní líc
   (návrh 3.2).
2. Posun skříní s deskou → mikrovlnka jde s nimi (návrh 3.3).
3. Tiskárna na stole → hostitel = deska stolu; posun stolu ji posune, změna výšky stolu ji zvedne.
4. Digestoř `side: 'bottom'` pod horní skříňkou → horní hrana kusu na spodním líci skříňky.
5. Smazaná pracovní deska nebo zmenšený stůl → kus zůstane volně na místě s hláškou, příkaz nepadá (RC5).
6. `item.update`: posun po ploše projde; bod mimo plochu = chyba; `elevation` u kusu na ploše = chyba (RC6).
7. Kopie stolu s tiskárnou → kopie tiskárny leží na kopii stolu.
8. `item.list` / `appliance.list` vrací `mount` (volný = `{ kind: 'free' }`); vestavný spotřebič = `kind: 'slot'`.

Ukázka `?ukazka=predmet` (přepínač `predmet` zapnut natrvalo 2026-12-18): řádek Uložení v info boxu a pokládání
na plochu nástrojem Předmět. Data (`Item.mount` místo `Item.host`) platí i bez přepínače.

## Schválení J1 a připomínky (2026-12-18)

- Uživatel: „Tiskárna na stole se pohybuje se stolem, jak má.“ „Jinak je to OK.“ → přepínač `predmet` zapnut.
- **Opraveno:** „mikrovlnka je na desce, ale když pohnu skříní a deska, která je na skříni, odjede, tak
  mikrovlnka je na místě“. Příčina: soustava pracovní desky byla soustava její *první* skříňky; posun jiné
  skříňky (té pod mikrovlnkou) desku nad ní přepočítal, ale mikrovlnku ne – a posun první skříňky naopak
  mikrovlnku odvezl. Teď si uložení na desce pamatuje skříňku pod kusem (`mount.host.cabinet`, Rozhodl Code 9);
  testy `item/mount.test.ts` 11–12 a krok scénáře AI. Myš i AI posouvají týmž příkazem `selection.move`.
- **Fronta po P2b PS6 a A5 sestavách – kuchyňská linka jako sestava.** Uživatel: „podle mě by se měla dělat
  i kuchyňská linka jako sestava v editoru nábytku, až bude hotový, a pak to možná bude fungovat trochu
  jinak“. Teď se nic nemění; po editoru šablon (PS6) a sestavách (A5) navrhnout linku (skříňky + deska +
  spotřebiče) jako sestavu a znovu posoudit, k čemu se váže kus na desce.
- **Značky předmětů v Editoru 2D** (zapsáno do etapy J8): značka typu (`ItemType.planSymbols`) bude blok účelu
  „Značka“ v okně Editoru 2D (`docs/STAV-editor-2d.md`, ED2) a malý editor značek zanikne. Uživatel:
  „rozhodně to tam chci přesunout, protože v tomto malinkém editoru jsou velice omezené možnosti kreslení“.
  Malý editor se do J8 neupravuje.
- Drobnost do fronty: `docs/fronta-nalezu-2.md` PR-J1-1.

## Rozhodl Code (k potvrzení) – J1

1. `mount` je nepovinný – chybí = volně stojící kus; dotazy vracejí `{ kind: 'free' }`, příkazy ho přijmou.
   `point`, `rotation` a `elevation` zůstávají na kusu jako dopočtený stav (kreslení a výkazy se nemění).
2. Přihrádka (`kind: 'slot'`) nese dnešní vazbu spotřebiče beze změny (cabinetId, path, space). Parametr
   příkazů `host` nahradil `mount` – dvě cesty vedle sebe nejsou.
3. V J1 jen horní a spodní líc; boční líce a hostitel „jiný předmět“ přijdou s J3 / J8.
4. Soustava plochy: pracovní deska = soustava skříňky pod kusem (bod 9); dílec = soustava skříně posunutá do rohu
   dílce. `u, v` = střed kusu, `angle` = natočení kusu proti skříni (jako hostitelská plocha v Revitu).
5. Výška: horní líc = líc − zapuštění výřezu (u varné desky), spodní líc = líc − výška kusu.
6. Bez `host` se plocha vybere pod středem kusu: nahoře přednost pracovní deska, pak nejvyšší vodorovný dílec;
   dole nejnižší.
7. Posun nebo kopie samotného kusu plochu přepočte; vyjede-li mimo plochu, zůstane volně s hláškou. Výslovný
   `item.update` s bodem mimo plochu je chyba. Změna parametrů drží střed kusu na místě.
8. Změna velikosti stolu zachová id desky stolu (ověřeno testem), takže tiskárna zůstane uložená.
9. (Oprava 2026-12-18) Uložení na pracovní desce nese i skříňku pod středem kusu (`host: { worktop, cabinet }`);
   kus jde s ní, posun jiných skříněk pod deskou ho nechá stát (jako kus hostovaný na části plochy v Revitu).
   Vypadne-li skříňka z desky (smazaná), uložení se přepočte z dnešní polohy – kus zůstane na místě, nebo
   volně s hláškou, když už pod ním deska není. Bez `cabinet` (parametr příkazu) se skříňka najde pod kusem.
   Posun samotného kusu na jinou skříňku ho převáže k ní.

## Předávka J2

- J1 je na webu (přepínač `predmet` zapnut natrvalo; odstranění přepínače podle `zapnout-flag` později).
- Kus na pracovní desce nese `host.cabinet` (skříňka pod kusem) – výřez dřezu / varné desky v J2 jde se stejnou
  skříňkou; `faceMountAt` / `facePose` z `item/face-frame.ts` to už řeší.

- Výřez v pracovní desce se dnes hledá podle bodu (`cutout/follow.ts`); v J2 ho vezme z `mount` kusu
  (varná deska a dřez s `mount face` na desce). `cutoutSpecOf` je už exportovaný (používá `face-frame.ts`).
- `appliance.placeHood` a výška digestoře nad deskou → digestoř s `mount face bottom` pod skříňkou nebo volně.
- Varná deska se dnes ještě pokládá bez `mount` (scéna `spotrebice`); J2 ji převede.
