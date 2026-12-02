# 71 – Nástroje, CI a nastavení

Rozsah: `tools/` (6 souborů), `.github/workflows/ci.yml`, `.husky/pre-commit`, `eslint.config.js`,
`vitest.config.ts`, `apps/sandbox/vite.config.ts`, `apps/sandbox/playwright.config.ts`, `package.json`,
`.gitignore`, `.prettierignore`, `tsconfig*.json` – asi 17 souborů. Cesty jsou od kořene repa.

Jak jsem část četl: všechno řádek po řádku. Stav CI jsem ověřil přes veřejné rozhraní GitHubu (posledních
60 běhů: 46 úspěšných, 4 zrušené, 10 právě běží; jeden běh trvá 9–13 minut).

Obecně: pravidla z `CLAUDE.md` mají strojové hlídače – velikost souborů (skript + test, běží před commitem
i v CI, výjimky jsou prázdné), zákaz API prohlížeče a souborů v jádře (ESLint), shoda příkazů rozhraní
s nástroji AI a zákaz pevných barev a per v generátorech (testy v `tools/`). Web se nasadí jen po úspěšných
kontrolách a testech včetně prohlížečových. Žádné tajné údaje v repu, soubory `.log` a výsledky testů se
neverzují. Všechny dokumenty v `docs/` jsou pod doporučeným limitem velikosti.

## Nálezy

**71-1 | tools/generator-rules.test.mjs:9–15 a 25–34 | D | střední | jisté**
Hlídač „generátory nevolí vzhled samy“ (základy 11 a 32) kontroluje jen soubory, jejichž název začíná
`draw` – 22 souborů. Primitiva kresby ale vytváří asi 90 souborů jádra (značky, popisky, půdorysy oken,
schodiště, zábradlí, elektro, řezy trámů mají jiné názvy), takže tři čtvrtiny generátorů hlídač nevidí.
Nehlídá ani typ čáry zapsaný napevno (`lineType: 'solid'`, nález 30-1) a barvy oken (15-1).
Návrh: vybírat soubory podle obsahu (vytváří primitivum `kind: 'line' | 'fill' | 'hatch' | 'text'`), ne
podle názvu, a přidat pravidlo na typ čáry; výjimky (2D kresba, kde barvu zadává uživatel) vyjmenovat.

**71-2 | tools/ui-commands.test.mjs:19–24 a 39–44 | D | střední | jisté**
Hlídač „rozhraní používá jen příkazy, které vidí AI“ hledá jen volání s názvem příkazu zapsaným přímo
v závorce (`run('wall.create'`). Nevidí příkazy předané proměnnou (nástroje Schodiště, Zábradlí,
Prodloužit / Oříznout, přesun v řezu, tabulky operací u desek a střech), náhledy (`preview('…')`) ani přímé
`editor.execute`. Druhá kontrola podle názvu slibuje „žádné editor.load / přímé přiřazení modelu“, ale hledá
jen přiřazení `.model =`; volání `editor.load` a `restoreState` (cvičná lekce, 05-1) neprověřuje. Hlídač tak
nechytí přímé Zpět (60-2) ani pomocníky zápisu dovezené z jádra (44-2).
Návrh: názvy příkazů v rozhraní držet jako typ odvozený z registru (překlep nebo neexistující příkaz pak
chytí kontrola typů) a přímý přístup k editoru povolit pravidlem ESLint jen ve složce `session/`.

**71-3 | .github/workflows/ci.yml:3–8 a 12–41 | C | nízký | jisté**
Každý push na `main` spustí celý běh – i když se změnil jen dokument: 409 testů v prohlížeči, sestavení
a nové nasazení webu, 9–13 minut. Běhy téže větve se navzájem neruší, takže série malých commitů (pravidlo
„malé commity“) běží souběžně; během této revize jich najednou běželo deset. V e2e kroku se web sestaví
(spouští ho Playwright) a pak se v kroku „Sestavení sandboxu“ sestavuje podruhé. Při selhání testu
v prohlížeči se neuloží záznam (trace, snímek), takže chybu z CI nejde dohledat bez zopakování u sebe.
Návrh: `paths-ignore: ['docs/**', '**/*.md']` pro push, `concurrency` se zrušením staršího běhu u kontrol,
sestavit jednou a výsledek předat e2e, při selhání nahrát `playwright-report` jako artefakt.

**71-4 | eslint.config.js:28–52 | D | nízký | jisté**
Zákaz API prohlížeče v jádře nezahrnuje hodiny a náhodu (`Date`, `Math.random`, `performance`). Dnes je
jádro používá jen na třech místech a správně (výchozí zdroj náhody pro GlobalId, výchozí hodiny paměťového
úložiště, výpočet slunce), ale nic nebrání tomu, aby se čas nebo náhoda dostaly do příkazu – a příkaz má být
opakovatelný (základ 6, stejný vstup = stejný model).
Návrh: zakázat `Date.now`, `new Date()` bez parametru a `Math.random` v `packages/core` s výjimkou těch
tří souborů.

## Bez nálezů

`tools/check-size.mjs`, `tools/size-rules.mjs` a test, `tools/size-exceptions.json`, `.husky/pre-commit`,
`vitest.config.ts`, `apps/sandbox/vite.config.ts`, `apps/sandbox/playwright.config.ts` (opakování v CI –
nález 70-1), `package.json`, `.gitignore`, `.prettierignore`, `tsconfig.base.json`.
