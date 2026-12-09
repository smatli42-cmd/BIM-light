---
name: drobnost
description: Postup pro drobnost v BIM-light – jedna oprava nebo úprava do ~100 řádků bez změny formátu dat (čára, slovo, výchozí hodnota, malá chyba). Použij, když zadání je 1–2 věty nebo screenshot a chování je jasné.
---

# Drobnost

Bez lidské brány a bez dokumentů. Když se ukáže, že jde o víc (formát dat, víc oblastí, nejasné chování),
přestaň a napiš koordinátorovi, že jde o funkci.

1. Najdi místo v kódu (Grep). Nečti `docs/` celé – jen pravidlo, které se oprava týká.
2. Napiš test, který chybu chytí (název začíná odkazem na zdroj), nebo pořiď snímek scény před opravou
   (`app_capture` / `drawing_render`).
3. Oprav. Místně jen dotčené: `npx vitest related <změněné soubory> --run`, případně jedna e2e spec oblasti;
   `npm run typecheck` a `npm run lint`, když jsi měnil typy nebo importy.
4. Commit česky, jedna věc. Ubývá-li test, do zprávy řádek `Testy: <důvod>`; mění-li se zlatý snímek,
   `Snímky: <důvod>` (jinak hlídač změn v CI větev nepustí).
5. `git fetch origin && git rebase origin/main`, pak `git push origin HEAD:auto/<jméno>` (malá písmena,
   pomlčky). CI pustí všechny kontroly a po zelené sama posune `main`, nasadí web a větev smaže. Červená CI =
   oprav a pushni znovu do téže větve. Mechanika: `docs/postup-ci-prepinace.md`.
6. Ověř web: `https://smatli42-cmd.github.io/BIM-light/verze.txt?v=<číslo>` ukazuje tvůj commit (~5 min).
7. Zpráva: co se změnilo (1–2 věty), příkaz testu s výstupem, odkaz `?ukazka=<klíč>`, kde to jde vidět.

Nápověda jen když se mění ovládání; `docs/STAV.md` ani `docs/modely-chybovost.md` se nepíšou. Kontrola
`kontrola-rozdilu` se u drobnosti nespouští.
