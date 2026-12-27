# Návrh: přehlednější Obsah (seznamy Projekt a Pohledy)

Stav: **schváleno uživatelem 27. 12. 2026: Projekt A a Pohledy A.** Etapy OB1 a OB2 jsou postavené za přepínačem
`?flags=obsah-seznam`, stav a rozdíly proti maketě: `STAV-obsah.md`.

- Klikací maketa: https://claude.ai/artifact/Dk8wEuSTSCXkRYL4PSgKBy (soukromá). Totéž v repu:
  `docs/navrh-obsah/index.html`, skládá se příkazem `node docs/navrh-obsah/sestav.mjs`.
- Přímý odkaz na stav: `#projekt-a`, `#pohledy-c`, `#vedle-projekt`, `#vedle-pohledy`, `#organizator`.

Podnět uživatele 27. 12. 2026: s výkresy skříní bude seznam dlouhý, kusy mají jít sbalit; Pohledy jsou nepřehledné
a delší názvy se tam nevejdou. Maketa má vymyšlený projekt se 4 podlažími, 14 kusy nábytku a 40 uloženými pohledy.
Dnešní seznam Projekt by měl 144 řádků, doporučený Strom jich po otevření ukáže 31.

## 1. Varianty

| | Projekt | Pohledy |
|---|---|---|
| **A (doporučeno)** | **Strom podle druhu:** skupiny i kusy se sbalí, u sbalených je počet. | **Složky s čísly výkresů:** název přes celou šířku, pod ním měřítko a číslo výkresu. |
| B | **Rozcestník s náhledy:** nejdřív druh, potom kus, jeho pohledy jako obrázky. | **Karty s náhledem:** složka ukáže, kolik je na výkresech, uvnitř karty s obrázkem. |
| C | **Podle podlaží a místností:** půdorys, obklad a nábytek jedné místnosti pohromadě. | **Soupiska podle výkresů:** nahoře, co na výkresu chybí, s tlačítkem *Umístit*. |

**Doporučení: Projekt A a Pohledy A.** Oba seznamy se ovládají stejně, je v nich vidět nejvíc věcí najednou a řazení
zůstává, jak ho uživatel zná. To hlavní z C je v A také: *Dělit podle › Výkres* a filtr *Jen bez výkresu*.
Dvojice B a B je hezčí na pohled, ale k pohledu jiného kusu vedou tři kliknutí. Dvojice C a C je dobrá pro interiéry
a dokončování, pro celý dům je pomalejší.

## 2. Co platí ve všech variantách

1. **Lišta je jeden řádek:** hledání, sbalit vše, vybrat víc; v Pohledech navíc *Dělit a filtrovat* a **+** (nový pohled
   z okna, prázdný půdorys, situace, složka). V panelu 300 px jsou *Sbalit vše* a *Vybrat* v nabídce *Dělit a filtrovat*.
2. **Hledání** jde přes všechno, bez háčků, i podle kusu, místnosti a čísla výkresu. Sbalené skupiny se při hledání
   otevřou a pak se vrátí. Pod výsledky je, kolik jich je v druhé záložce.
3. **Otevřený pohled** je vždy v patičce panelu; klik ho v seznamu ukáže. U sbalené skupiny je jeho jméno s tečkou.
4. **Sbalení se pamatuje** (v prohlížeči, ne v projektu).
5. **Název se láme až na konci řádku**, nikdy se nezkrátí tečkami. ⋯ je u pravého okraje a nahrazuje i křížek.
6. **Jméno kusu se uvnitř kusu neopakuje:** „půdorys (2)“ místo „V1 Výdejní pult – půdorys (2)“. 3D kusu je jen u kusu.
7. **Víc řádků:** *Vybrat*, nebo Ctrl a Shift + klik. Hromadné úpravy se ukážou dole až po výběru: zařadit do Pohledů,
   na výkres, do složky, měřítko, sada, smazat.
8. **Na výkresu:** plný čtvereček a číslo výkresu; prázdný čtvereček a „bez výkresu“.
9. **Organizátor** má ve sloupcích Projekt a Pohledy tytéž seznamy, řádky jdou vybrat i přetáhnout na složku a na výkres.

## 3. Co je převzato odkud

| Zdroj | Převzato |
|---|---|
| Revit, Project Browser | strom se skupinami; volba, podle čeho se dělí; pohled, který není na výkresu; čtvereček plný / prázdný (od verze 2023) |
| Archicad, Navigátor | Projekt a Pohledy jako dva seznamy, složky v Pohledech; hledání otevře zavřené složky, vrátí je zpět a platí i po přepnutí záložky (od verze 26) |
| Ardit a dnešní program | záložky Projekt, Pohledy, Výkresy, Export; pořadí skupin; tažení v Organizátoru |

Nepřevzato: až šest úrovní dělení (Revit) a klonované složky (Archicad); na dům je to složitější než užitečné.

Zdroje: [Revit, třídění](https://help.autodesk.com/cloudhelp/2022/ENU/Revit-Customize/files/GUID-FC5A8E35-BAC5-45AD-B6C2-B6B551417CF9.htm),
[Revit 2023, značka výkresu](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-WhatsNew/files/GUID-2E5992F0-91E4-4425-BF61-C03D01422FD5.htm),
[Archicad, hledání](https://community.graphisoft.com/t5/Project-data-BIM/Search-in-the-Navigator/ta-p/339165),
[Archicad, klon složky](https://help.graphisoft.com/AC/28/INT/_AC28_Help/030_Interaction/030_Interaction-7.htm).

## 4. Co maketa zjednodušuje

- **Jméno řezu, fasády, 3D a výkresu kusu v Pohledech** má maketa jiné než v Projektu. V programu je to jeden záznam
  s jedním jménem; dlouhý název se tedy ukáže v obou seznamech.
- **Složka a pořadí složek:** dnes má složku jen uložený půdorys a složky se řadí podle abecedy. Složka pro ostatní druhy
  a vlastní pořadí mění formát dat (jedno zvýšení).
- Kresby a náhledy jsou schémata. Skutečné náhledy (varianta B) by se musely počítat a ukládat, to je práce navíc.
- Neukazuje značku „● 3 úpravy“ a zámek z dnešních Pohledů; zůstanou na řádku s měřítkem. *Nastavení pohledu* a výčet
  úprav, dnes pod seznamem, mají jít do info boxu vlevo, kde už otevřený pohled je.
- *Zamknout*, *Vrátit ke stylu*, prázdný půdorys, situace a přejmenování kusu v maketě jen ohlásí, že se nemění.
- Záložky Výkresy a Export návrh nemění. Šířka 300, 390 a 520 px je i s lištou ikon vpravo, jako na snímku uživatele.

## 5. Etapy stavby (doporučená dvojice, přepínač `?flags=obsah-seznam`)

| Etapa | Obsah | Formát dat |
|---|---|---|
| OB1 | Společný seznam (skupina, řádek, hledání, patička, paměť sbalení) a **Projekt A**; 3D kusu jen u kusu | ne |
| OB2 | **Pohledy A**: lišta v jednom řádku, dělení podle druhu, kusu a výkresu, filtr, číslo výkresu | ne |
| OB3 | Složky pro všechny druhy pohledů, vlastní pořadí a prázdná složka | ano, +1 |
| OB4 | Výběr víc řádků a hromadné úpravy, každá jako jeden krok Zpět | ne |
| OB5 | Organizátor se stejnými seznamy; pak zapnout a starý seznam smazat | ne |

OB1 staví na výkresu kusu (`nahledy/vykres-linky`), proto až po jeho sloučení. Každá etapa: příkaz pro AI, zkouška
v prohlížeči, ukázka s dlouhým projektem a nápověda.

## 6. Rozhodnutí

Uživatel 27. 12. 2026 schválil dvojici **Projekt A a Pohledy A**.
