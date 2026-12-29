# Zátěžová zkouška modelu

Zkouška staví náhodné domy: vezme hotovou ukázku a pustí na ni desítky náhodných příkazů (kreslení, úpravy, kopie,
zrcadlení, mazání). Hledá pád, ztracená data a výkres, který se nenakreslí. Vznikla při revizi 24. 12. 2026,
nálezy: `docs/revize/2026-12-24-data-ai.md`.

## Co se kontroluje

Po každém příkazu:

- příkaz projde, nebo je řádně odmítnut; nespadne a při odmítnutí model nezmění,
- náhled (`dryRun`) dá totéž co provedení a nic nezmění,
- Zpět vrátí přesně předchozí stav, Znovu přesně následující,
- model je celistvý (žádný odkaz do prázdna, žádné nečíslo) a po uložení a otevření stejný,
- náhodný dotaz AI nespadne.

S volbou `--mezipameti` navíc po každém kroku, po Zpět i po Znovu: půdorysy, řezy, výkazy a 3D spočítané tak, jak je
počítá program (s mezipamětí z předchozích kroků), se rovnají výpočtu od začátku nad kopií modelu. Rozdíl = na
obrazovce by zůstal starý stav. Dlouhá zkouška porovnává i pohledy na stěny, 3D kresby, výkresy a všechny dotazy registru.

Na konci: všechny půdorysy, řezy, pohledy na stěny, výkazy, výkresy, 3D a IFC se spočítají; kopie výběru do jiného
projektu, šablona, nový projekt z ní a převzetí nastavení dají zdravý model; zápis AI nanečisto nic nezmění.

## Krátká zkouška (CI)

`packages/ifc/src/zatez.test.ts` – 10 pevných semínek nad rychlými ukázkami a 9 pro mezipaměti, asi minuta. Semínko = číslo, které určí celý
průběh, takže každý nález jde zopakovat.

```
npx vitest run packages/ifc/src/zatez.test.ts
```

## Dlouhá zkouška (ručně)

```
node tools/zatez.mjs --od 1 --do 400 --kroku 60 --jader 2
```

| Volba | Co dělá |
|---|---|
| `--od`, `--do` | první a poslední semínko; jedno semínko = stejné číslo v obou |
| `--kroku` | příkazů v jedné posloupnosti (výchozí 60) |
| `--jader` | kolik procesů najednou; víc než 2 jen na volném počítači |
| `--minut` | po téhle době už nezačne další semínko |
| `--stejne-vstupy` | nestaví ukázky znovu (ušetří asi 30 s); po změně ukázek ji vynech |
| `--bez a.b,c.d` | tyhle příkazy nevolat (známý, zatím neopravený nález) |
| `--mezipameti` | porovnat mezipaměti s výpočtem od začátku (mnohem pomalejší) |
| `--jen wall.,roof.` | jen příkazy s tímto začátkem názvu |
| `--ukazky dum,vikyr` | jen tyto ukázky |

Za minutu projde asi 30 semínek. Nálezy se zapisují průběžně do `node_modules/.cache/zatez/nalezy.json`; každý má
nejmenší posloupnost příkazů, která ho ukáže. Krok delší než 2 minuty se hlásí jako zacyklení, proces ukončený bez výsledku (došla paměť) jako pád procesu.

**Semínko platí jen pro stejný kód:** přibude-li příkaz nebo ukázka, dá stejné číslo jiný průběh. Proto se z každého
nálezu dělá obyčejný test se zkrácenou posloupností u opraveného místa.

## Kdy ji pustit

Po velké změně, která sahá na mazání, kopie, skupiny, podlaží nebo formát dat, a před ostrou prací.

## Kde co je

`packages/core/src/testing/stress/`: `params.ts` náhodné parametry ze schématu příkazu, `corpus.ts` vzory volání
z ukázek, `run.ts` průběh, `checks.ts` kontroly, `stale.ts` mezipaměti, `cross.ts` zkoušky mezi projekty, `shrink.ts` zkrácení. Nový příkaz
i nová ukázka se zapojí samy. `tools/zatez.mjs` rozděluje semínka mezi procesy.
