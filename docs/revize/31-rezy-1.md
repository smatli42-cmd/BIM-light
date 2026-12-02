# 31 – Řezy a pohledy, 1. část (kresba řezu, řezání prvků, automatické pohledy)

Rozsah: `packages/core/src/section/`, soubory `annotations` až `levels` – 22 souborů (z toho 6 testů).
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: celý průběh kresby řezu (`draw.ts`), obsah řezu pro AI (`content.ts`) a automatické pohledy
(`elevations.ts`, `commands/section/auto.ts`) řádek po řádku; řezání prvků rovinou a napojení trámů (`cut.ts`,
`cut-bands.ts`, `convex-solids.ts`, `beam-joins.ts`, `frame.ts`, `front.ts`, `edge-level.ts`, `grips.ts`,
`draw-fills.ts`) na stavbu, výjimky a pevné hodnoty grafiky.

Obecně: řez je pohled počítaný z modelu (základ 4) – nic se neukládá jako kresba, uloží se jen čára řezu,
směr, hloubka a anotace. Řezané prvky mají vrstvy a šrafy materiálů, pohledové hrany se zakrývají podle hloubky.
Pera, barvy a šrafy jdou přes funkci grafiky; vzdálená oblast je efekt ve stylu.

## Nálezy

**31-1 | section/draw.ts:200–249 (`drawSection`), :101–119 (`drawProjectionFills`) | C | střední | jisté**
Kresba řezu se počítá celá znovu při každém volání, bez mezipaměti: řez a průmět všech stěn, desek, střech
a trámů celého modelu, zakrývání hran a výplně pohledových ploch. Výplně navíc pro každou plochu odečítají
obrysy všech bližších ploch (rozdíl mnohoúhelníků každý s každým, bez předvýběru podle obálky) – u pohledu
na dům s krovem (stovky trámů) to roste s druhou mocninou. Okno řezu volá kresbu s náhledovým modelem
(`apps/sandbox/src/ui/section/SectionCanvas.tsx:131`), tedy při tažení v půdorysu vedle otevřeného řezu při
každém pohybu myši. Návrh: mezipaměť kresby řezu podle identity částí modelu, na kterých závisí (prvky, typy,
styl řezu); ve výplních nejdřív vybrat plochy s překrývající se obálkou; změřit na ukázce `dum`.

**31-2 | commands/section/auto.ts:73–79 (`followElevations`) + section/elevations.ts:58–66 | C | nízký | jisté**
Po každém příkazu i náhledu, který změní jakýkoli prvek, se znovu spočítá obálka celé budovy (všechny stěny
rozložené na body, všechny desky) kvůli čtyřem automatickým pohledům – i když se obálka většinou nezmění.
Návrh: obálku držet v mezipaměti a přepočítat jen při změně stěny nebo desky na okraji; v náhledu vynechat.

**31-3 | section/levels.ts:72 | B | nízký | jisté**
Čára výškových úrovní v řezu má typ čáry zapsaný pevně – součást nálezu 30-1.

## Bez nálezů

`annotations.ts`, `beam-joins.ts`, `content.ts`, `convex-solids.ts`, `cut.ts`, `cut-bands.ts`, `draw-fills.ts`,
`edge-level.ts`, `elevations.ts` (kromě 31-2), `facts.ts`, `frame.ts`, `front.ts`, `grips.ts`, `levels.ts`
(kromě 31-3). Chybějící řez vyhodí výjimku jen ve funkci kresby volané s neexistujícím id; příkazy řez ověřují.
