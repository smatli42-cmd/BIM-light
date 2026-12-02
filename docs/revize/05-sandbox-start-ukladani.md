# 05 – Sandbox: start aplikace, nabídka Soubor, hranice chyb, bezpečný režim

Rozsah: `apps/sandbox/src/app/`, `main.tsx`, `ui/project/`, `ui/guard/`, `ui/safe/` – 15 souborů; k tomu
`lessons/runner.ts`, protože cvičný projekt lekce zasahuje do ukládání. Cesty jsou od `apps/sandbox/src/`.

## Nálezy

**05-1 | ui/project/actions.ts:50–63 (+ lessons/runner.ts:56–58, ui/project/use-project-keys.ts:9–15) | A | vysoký | jisté**
Lekce s cvičným projektem vymění model uvnitř téhož sezení (`s.editor.load(practiceModel())`), původní projekt
drží jen v paměti. `saveFile` bere `s.model` a zapamatovaný odkaz na soubor uživatele (`st.ref`) a nekontroluje,
že model patří projektu. Ctrl+S (nebo Soubor › Uložit) během lekce tak přepíše soubor projektu na disku cvičným
projektem a ohlásí „Uloženo“. Zavření záložky během lekce navíc nevaruje (`isDirty` je pro cizí model `false`).
Původní projekt pak zůstane jen ve verzích v prohlížeči. Stejně „Stáhnout projekt (záchrana)“ (ui/safe/rescue.ts:11–15)
během lekce stáhne cvičný projekt a Nový / Otevřít zahodí původní projekt bez uložení posledních změn.
Návrh: cvičný projekt otevírat jako samostatné sezení (jako `openSession`) a po lekci se vrátit; hned teď
aspoň v `saveFile`, `downloadProject` a `leaveProject` odmítnout práci, když `model.project.id !== st.key`.
Test: Ctrl+S v lekci nesmí změnit soubor.

**05-2 | ui/project/actions.ts:84–90 | A | střední | jisté**
(Doplněno při opravě 2026-12-02: obě místa, která funkci volají – Poslední projekty a nabídka obnovy – právě
otevřený projekt ze seznamu vyřazují, takže z rozhraní se chyba dnes vyvolat nedá; dopad je proto spíš nízký.)
`openRecent` přeskočí `leaveProject`, když uživatel v Posledních projektech klikne na právě otevřený projekt.
Sezení se nahradí poslední verzí z prohlížeče: změny mladší než poslední průběžné uložení (do 1 s, nebo
všechny od chvíle, kdy průběžné ukládání selhalo kvůli místu) zmizí bez dotazu.
Návrh: uložení a dotaz (`leaveProject`) dělat vždy; u téhož projektu při neuložených změnách nabídnout „Vrátit
se k poslední uložené verzi?“.

**05-3 | ui/project/actions.ts:93–94 | A | nízký | jisté**
`restoreVersion` volá `leaveProject`, ale jeho odpověď zahodí. Když průběžné uložení nejde a uživatel na dotaz
„Zahodit neuložené změny?“ odpoví Zrušit, návrat k verzi proběhne stejně. Návrh: `if (!(await leaveProject(s))) return;`.

**05-4 | ui/project/actions.ts:53 (+ session/project.ts:103) | A | nízký | podezření**
(Doplněno při opravě 2026-12-02: souběh ověřen testem `persistence/project-archive-queue.test.ts` – pomalé průběžné
uložení přepsalo ukazatel i příznak novějšího ručního; opraveno frontou zápisů.)
Ruční uložení zapisuje verzi do prohlížeče mimo frontu průběžných uložení. Běží-li obě zároveň, rozhodne
o ukazateli a příznaku „neuloženo“ ta, která doběhne později. Může tak zůstat „neuloženo“ u projektu uloženého
do souboru (nabídka obnovy po startu nabídne starší stav než soubor), a kdyby uživatel obnovu přijal a uložil,
přepíše novější soubor starším stavem. Okno je úzké (desítky ms), zvětšuje ho pomalý zápis z 02-4.
Návrh: všechny zápisy verzí jednoho projektu řadit do jedné fronty uvnitř `ProjectArchive`.

**05-5 | ui/guard/Guard.tsx:39–52 (+ main.tsx:56) | A | nízký | jisté**
Hláška hranice chyb nabízí jen „Zkusit znovu“. Když spadne horní lišta (kde je Nastavení › Stáhnout projekt
a nabídka Soubor), k záchrannému stažení se myší nejde dostat, zbývá Ctrl+S – základ 35 žádá záchranu „vždy“.
Opakovaný pád části zachycený hranicí se navíc nepočítá jako nedokončený start (značka se maže po prvním snímku),
takže bezpečný režim se sám nezapne. Návrh: do hlášky hranice přidat „Stáhnout projekt“ a po druhém pádu téže
části odkaz „Spustit v bezpečném režimu“.

**05-6 | app/test-hook.ts (+ app/boot.ts:33) | D | nízký | jisté**
Testovací rozhraní `window.__bim` (včetně `run` – spuštění libovolného příkazu) se instaluje i v nasazené
aplikaci. Není to bezpečnostní díra (vše běží u uživatele), ale je to veřejná cesta do editoru mimo rozhraní.
Návrh: instalovat jen ve vývojovém a testovacím sestavení, nebo to zapsat jako rozhodnutí.

## Bez nálezů

`app/boot.ts` (otevření projektu = nové sezení, posluchače chyb se přidají jen jednou), `app/App.tsx`
(každá část rozhraní má hranici chyb), `ui/project/leave.ts`, `ui/project/use-project-keys.ts`,
`ui/project/RecoveryBanner.tsx`, `ui/project/VersionsDialog.tsx`, `ui/project/ProjectMenu.tsx`,
`ui/guard/global-errors.ts`, `ui/guard/crash-probe.ts`, `ui/safe/SafeModeBanner.tsx`, `ui/safe/rescue.ts`
(kromě 05-1).
