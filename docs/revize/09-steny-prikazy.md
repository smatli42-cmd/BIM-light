# 09 – Příkazy stěn

Rozsah: `packages/core/src/commands/wall/` – 39 souborů (z toho 9 testů). Cesty jsou od `packages/core/src/`.

Pojmy: **napojení** = uložený vztah mezi stěnami (základ 24). **Popis stěny** (`WallSpec`) = data stěny bez id,
ze kterých se stěna znovu vytvoří při kopii a vložení ze schránky.

Obecně: příkazy stěn mění geometrii přes společnou funkci `applyWallChanges` (napojené stěny se natáhnou,
stěna zkrácená na nulu se odmítne); oblouk je ošetřený u délky, rozdělení, zrcadlení i změny měřítka.

## Nálezy

**09-1 | commands/wall/copy.ts:133–149 (+ instantiate.ts:43–58, apps/sandbox/src/interaction/clipboard.ts:49) | A | střední | jisté**
Schéma příkazu `wall.paste` zná u stěny jen typ, čáru, stranu, referenční čáru, výšku, horní profil, stav,
profesi a otvory a jiné klíče zakazuje. `specOf` ale u lichoběžníkové stěny přidá `taper` a u stěny z obrysu
`outline`. Ctrl+C / Ctrl+V takové stěny tedy skončí chybou „neznámý parametr“ a nic se nevloží.
Zároveň je schéma u `height`, `topProfile`, `openings` a `status` jen „objekt“ / „řetězec“ bez kontroly obsahu:
špatný stav (`status: "xyz"`) se zapíše do modelu, špatná výška vyhodí obyčejnou výjimku z `resolveHeight`
místo odmítnutí příkazu. Návrh: doplnit `taper` a `outline` a použít stejná schémata jako `wall.create`
(`HEIGHT_SCHEMA`, výčet stavů); test „vložení lichoběžníkové stěny a stěny z obrysu“.

**09-2 | commands/wall/merge.ts:38–75 | A | střední | jisté**
`wall.deleteNode` (sloučení dvou stěn v přímce) odebere druhou stěnu přímo (`removeElements`), ne přes
kaskádu mazání. Důsledky: elektro prvky na druhé stěně se smažou (navázaný přepočet `electro/follow.ts:70–75`
je umí přehostit jen na nově vzniklou stěnu, sloučená stěna existovala už předtím); značka typu, výškové kóty
a popisy skladby druhé stěny zůstanou jako sirotci; její kóty se smažou místo převedení na sloučenou stěnu.
Kontroluje se jen stejný typ a směr – různá výška, stav (stávající × nový) nebo strana tloušťky druhé stěny
se tiše zahodí a sloučená stěna převezme vše od první.
Návrh: prvky hostované na druhé stěně (elektro, značky, kóty) převést na sloučenou stejně jako otvory;
sloučení odmítnout, když se stěny liší výškou, stavem nebo polohou těla.

**09-3 | commands/wall/split.ts:88–111 (+ demolish.ts:20–43, extend-trim.ts – oříznutí uprostřed) | A | střední | jisté**
Rozdělení stěny vytvoří novou stěnu, ale nepřidá ji do skupiny, ve které původní stěna byla. Při úpravě mimo
režim Upravit skupinu (prvek vybraný Tabem) to navázaný přepočet skupin vyhodnotí jako změnu obsahu a propojené
instance nahradí kopií, ve které druhá část stěny chybí – v ostatních instancích se stěna zkrátí. Totéž u
vybourání části a oříznutí stěny uprostřed. Návrh: nová část dědí členství ve skupině původní stěny
(v `wall.split`, nebo obecně: prvek vzniklý dělením člena skupiny je členem).

**09-4 | commands/wall/outline-convert.ts:62–65 | A | nízký | jisté**
`wall.fromDraft` s `deleteDraft: true` smaže 2D čáru přímo: nekontroluje zámek čáry (jinde zamčenou kresbu
smazat nejde, `commands/edit/delete.ts:90`) a neuklidí kóty navázané na čáru (`pruneDraftDims`). Zůstanou
kóty bez cíle; je-li některá zamčená, hrozí stav z 01-4.
Návrh: mazat stejnou funkcí jako `selection.delete` (kontrola zámku + úklid kót).

**09-5 | commands/wall/connect.ts:20–42 | A | nízký | jisté**
`wall.connect` uloží napojení bez kontroly, že konec už napojený není (vznikne druhý vztah pro tentýž konec)
a že se stěny v daném místě opravdu stýkají. `wall.moveEndpoint` a `wall.cross` duplicitu kontrolují.
Návrh: odmítnout druhé napojení téhož konce na tutéž stěnu; u vzdálených stěn konec přitáhnout, nebo odmítnout.

**09-6 | commands/wall/thickness.ts:14–27 | D | nízký | jisté**
`wall.setThickness` při každé nové tloušťce založí nový typ stěny (bez původu v knihovně, bez značky) a typy
se tím množí; starý nepoužitý typ zůstává. Odpovídá rozhodnutí „tloušťku dává typ“, ale uživatel o novém typu
neví. Návrh: v hlášce po příkazu říct „vznikl typ …“, případně nabídnout úklid nepoužitých typů (`wallType.purgeUnused` existuje).

## Bez nálezů

`shared.ts`, `create.ts` (nulová délka a neplatná vazba výšky se odmítnou), `instantiate.ts`, `chain.ts`,
`corner.ts`, `endpoint.ts`, `move.ts`, `scale.ts`, `curve.ts`, `taper.ts`, `outline.ts` (úprava konců stěny
z obrysu se odmítne v `wall/shape.ts:50–62`), `height.ts`, `attach*.ts`, `join.ts`, `join-style.ts`,
`match.ts`, `properties.ts`, `trim-corner.ts`, `extend-trim.ts`. Rozdělení stěny přes otvor se odmítne,
otvory a napojení za bodem rozdělení se převedou na novou část.
