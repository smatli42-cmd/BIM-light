# STAV – vrstvy jako strom (hladiny a kategorie)

Návrh: `docs/navrh-hladiny-kategorie.md` (schválen 2026-12-12). Náhled: `nahledy/hladiny` →
`…/BIM-light/nahled/hladiny/?ukazka=hladiny`.

## Hotovo – H1 strom a anotace (2026-12-13, SCHEMA 98, čeká na schválení)

- Vrstva má `parentId`, `key`, `match` (`style/layer-tree.ts`); výchozí uzly `style/presets/layer-tree.ts`
  doplní `withLayerTree` (nový projekt i krok 97 → 98, stálá id `lt-<klíč>`).
- Viditelnost po cestě stromu (`treeLayerState`, `subjectState`); anotace = kategorie ∧ skupina
  (`annotationState`). Prvek patří do nejužší vrstvy, která na něj sedí.
- Panel Vrstvy jako strom (`LayerTree.tsx`): oko, ◐, rozbalení, hledání se synonymy, počty, modrá tečka,
  oddíl Skupiny anotací, totéž v režimu úpravy kombinace; ve 3D bez Anotací.
- Dotaz `layers.tree`, scénář `ai/scenario-layers.test.ts`.
- Účel řezu (pokyn uživatele 2026-12-13): `Section.purpose` (`building` | `furniture` | `fixtures`, chybí =
  stavební), `section.create { purpose }`, `section.setPurpose`, styl `sectionPurpose` (Nábytek → nábytek),
  info box Účel, Obsah › Řezy seskupené podle účelu.
- Sada Nábytek skrývá kategorii Výškové kóty (ne skupinu Řezy a pohledy).

## Rozhodl Code (k potvrzení)

1. **Podkategorie modelu jen tam, kde je určí kategorie nebo druh prvku**: Stěny a sloupy › Stěny / Sloupy /
   Lehké obvodové pláště; Desky › Stropní a základové desky / Podlahy a podhledy; Schodiště a zábradlí ›
   Schodiště / Zábradlí; Nábytek › Skříně na míru / Předměty; Situace › Terén / Zemní práce. Krov zůstává samostatná kategorie (ne
   pod Střechami): skrytá střecha ve 3D musí nechat krov vidět (e2e skryti-3d). Odloženo: Okna › Střešní okna a Niky (kategorie `opening` dnes nese i otvory v deskách – skrytí
   „Nik“ by skrylo i otvory), Desky › Spárořez a Popisky z položek kresby (razítko, popis okna – ovládá je
   „Co je vidět“, řádek stromu pro tutéž položku přijde s H3), Střechy › Vikýře (vikýř nemá kategorii),
   Elektro po skupinách značek (H2 spolu s Předměty).
2. **Řezy zařizovacích předmětů skryté ve všech výchozích sadách** (i v Nábytku). Revit: řez je vidět jen
   v pohledech své profese (Discipline / View Template), zařizovací předměty kreslí ZTI a koupelnový výkres;
   žádná výchozí sada ještě nepatří ZTI. Zapnou se ve stylu nebo v pohledu.
3. **Názvy podkategorií se neopakují** (Stropní a základové desky místo Desky › Desky, Řezy nábytku, Čáry
   a šrafy místo Kresba 2D): balíček zobrazení a Převzít nastavení párují vrstvy podle názvu.
4. **Řez nakreslený v sadě Nábytek = účel Nábytek** se řídí vlastností stylu `sectionPurpose` (data, ne kód):
   vlastní styl z Nábytku ji zdědí duplikací. V info boxu nástroje Řez jde účel zvolit ručně („podle sady“).
5. **Obsah › Řezy bez nadpisů skupin, dokud jsou všechny řezy stavební** – starý projekt vypadá stejně.
6. **◐ klik = ukázat vše** (rodiče i všechny potomky) jedním krokem Zpět; ve 3D po jednom příkazu na vrstvu.
7. **Počty prvků v půdorysu = prvky podlaží pohledu a značky řezů, které podlaží protínají**; ve 3D celý
   projekt.
8. **Bez přepínače `?flags=`**: strom mění formát dat (SCHEMA 98) a výchozí sadu Nábytek, přepínač by to
   neschoval – proto náhled `nahledy/hladiny` (postup /funkce krok 4).

## Rizika (kontrola rozdílu 2026-12-13, k řešení v H2 / H3)

- Převzít nastavení v režimu „ponechat obojí“ založí druhý uzel stromu se stejným `key` a `match`; shoda
  vybere první, kopie je bez účinku. Řešit párováním podle `key` (4.9) v H2.
- `layerCounts` se počítá znovu po každém příkazu (mezipaměť podle modelu); u velkého modelu zvážit klíč
  podle kolekcí prvků.
