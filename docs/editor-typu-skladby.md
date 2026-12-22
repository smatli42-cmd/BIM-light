# Editor typů – Stěny, Desky a Střechy: stav a rozhodnutí

Zadání `docs/maketa-editor-typu-ostatni.md`, oddíly 2.1–2.3 a kroky 1–2 z oddílu 6. Schváleno a zapnuto
natrvalo 2026-12-22 (staré formuláře stěn, desek a střech jsou smazané), ukázka `?ukazka=editor-typu-skladby`.
Formát dat beze změny. Výškové pásy, zakončení vrstev a ustoupení soklu jsou až další krok.

## Kde co je

- `apps/web/src/ui/type-editor/layer-types/` – okno pro stěny, desky a střechy v kostře `shell/`: `LayerList.tsx`
  společný seznam vrstev, `fields.ts` tabulka číselných polí (klíč míry, pohled, příkaz), `help.ts` věty pod
  náhled, `summary.ts` souhrny, `sec-*.tsx` sekce, `head.tsx` hlava a ⋯, `TemplateMenu.tsx` Nový ▾.
- `apps/web/src/ui/layer-picture/` – kresby: řez, celá výška, půdorys, od vpusti k atice, okap, štít, 3D, dlaždice.
- `packages/core/src/type-cut/` – geometrie řezů ze stejných generátorů jako výkres; `composition/thermal.ts` výpočet
  U a dotaz `type.thermal`; `commands/composition/layer-tools.ts` rozdělit, kopie, vlastní skladba.

## Co bylo × kde je teď

| Starý formulář | Teď |
| --- | --- |
| Seznam typů, hledání, počet použití | seznam vlevo se skupinami, miniaturou a počtem |
| Značka, název, Duplikovat | hlava typu |
| Nový, knihovna typů, Ze vzoru (ploché střechy) | Nový ▾ s obrázky vzorů; Ze vzoru… u ploché střechy |
| Smazat typ, vyčistit nepoužité | ⋯; použitý typ jde nahradit jiným a smazat |
| Skladba (výběr), „Sdílí N typů“ | sekce Skladba, názvy typů po najetí na větu; „Jen pro S1“ dá typu vlastní kopii |
| Vrstva: vzorek, materiál (i „…“), tloušťka | řádek vrstvy; „…“ je poslední položka výběru materiálu |
| Funkce vrstvy, ↑ ↓ ×, + vrstva | pod vybranou vrstvou, pořadí i tažením; Přidat vrstvu pod seznamem |
| Prodloužení nahoře / dole, proměnná vrstva | pod vybranou vrstvou |
| Celková tloušťka | „celkem“ pod seznamem a v řezu |
| Referenční čára | vlastní sekce, čtyři dlaždice |
| Vlastnosti typu stěny (5 polí) | Vlastnosti a výpis |
| Název skladby, použít pro stěnu / desku / střechu | Vlastnosti a výpis |
| Deska: funkce, nosná | Druh desky |
| Vytažení hydroizolace, pochozí | Okraj a provoz |
| Střecha: hranice přesahu, krokve a jejich materiál, krajní krokev | Přesah |
| V přesahu (u vrstvy), materiál krokví | „V přesahu pokračuje“ a „Materiál krokví“ pod vybranou vrstvou |
| Podbití okapu a štítu | Podbití |
| Náhled půdorys / řez / 3D | záložky nad náhledem |
| Stěna s více výškovými pásy (jen data) | Pás stěny nad seznamem; další pásy se neztratí |

Nové: rozdělit a kopírovat vrstvu, U, čelní prkno, žlab, Nový u střech, kopie jen pro vybrané kusy.

## Rozhodl Code (k potvrzení)

1. **Požadované hodnoty U** nejsou. Vydání ČSN 73 0540-2:2011 přestalo platit 1. 9. 2025 a hodnoty nového se
   nepodařilo doložit. Sekce ukazuje U, λ a R vrstev a hmotnost.
2. **Vrstva bez λ** se nezapočte, editor ji vyjmenuje a souhrn píše „U ≤“ (skutečné U je nižší).
3. **Šrafy a řezy** jsou z knihovny projektu a z generátorů výkresu, proto vypadají jinak než v maketě: krytina, latě a
   kontralatě jsou souvislé vrstvy, krokve jsou jen v pohledu Řez a ve 3D (rozteč 620 mm, jen pro představu).
4. **Spád** v náhledu nemá procenta („spád nastavuje deska“) – typ je nezná, má je každá deska.
5. **Délka přesahu** ve vzoru je 600 mm u okapu a 400 mm u štítu, sklon ve 3D 30°.
6. **Výška čelního prkna** se měří od spodku podbití nahoru, jak ji počítá model; maketa říká „od horního líce krokve
   dolů“.
7. **Celá výška** je bez pásů, se zvětšeným koncem stěny a kótami prodloužení.
8. **Podrobnosti vrstvy** otevře klik na číslo nebo na vrstvu v náhledu, ne psaní v poli (seznam by poskakoval).
9. **Nová vrstva** přijde pod vybranou, uvnitř jádra je také jádro (jádro musí být souvislé).
10. **Ze vzoru…** a Nový ▾ zakládají vždy nový typ, otevřený typ se nezmění. Prázdný typ má jednu vrstvu 200 mm.
11. **Duplikovat** desku nebo střechu dá kopii i vlastní skladbu; jinak by změna kopie změnila i původní typ.
12. **„auto“ u přesahu** má pod sebou větu, co to znamená u vybrané vrstvy.
13. **Zvýraznění** při najetí na nejmenší tloušťku patří jen tomu poli; maketa zvýrazní i dlaždice nad ním.
14. **Stěna s více pásy** otevře horní (hlavní) pás a U se počítá pro něj; `type.thermal` umí i jiný (`bandIndex`).
15. **Typ, který drží jen vikýř**, to v pruhu řekne („typ vikýře V1“); při mazání přejde i vikýř na náhradu.

## Další krok (výškové pásy a zakončení vrstev)

- `TypeRef.band` už pás nese; kresby stěny berou `band`. Přibudou sekce `bands` a `ends` v `sec-wall.tsx`.
- Výpočet U je jeden (`thermalOf`), berou ho i popisky a výkaz stěn (`wallUValue`).
