# 04 – Sandbox: session (stav aplikace, Undo, průběžné ukládání)

Rozsah: `apps/sandbox/src/session/` – 36 souborů. Cesty níže jsou od `apps/sandbox/src/`.

Pojmy: **session** = stav jedné otevřené aplikace (editor, výběr, okna, volby nástrojů). **Průběžné ukládání** =
verze projektu zapsaná do prohlížeče 1 s po poslední změně.

Model se v celé složce mění jen přes `s.run(...)`, tedy příkazem z registru (základ 6) – přímý zápis do modelu
jsem nenašel. Volby nástrojů (`*-defaults.ts`) jsou jen stav rozhraní.

## Nálezy

**04-1 | session/groups.ts:155–173 (+ interaction/keyboard.ts:44–46) | A | střední | jisté**
V režimu Upravit skupinu jde Zpět (Ctrl+Z, tlačítko v liště) bez omezení. Režim si pamatuje jen délku historie
na začátku (`start`). Když uživatel udělá Zpět víckrát, než kolik kroků v režimu provedl, vrátí i kroky před
vstupem do režimu; „Zrušit“ pak nevrátí model do stavu při vstupu (zásobník je kratší než `start`, `rollback`
neudělá nic) a „Hotovo“ sloučí jen část kroků. Navazuje na 01-1 a 01-2.
Návrh: v režimu úprav dovolit Zpět jen po `start` (jinak nabídnout Zrušit) a Zrušit řešit návratem k uloženému
modelu `e.base` přes značku v historii, ne přes index.

**04-2 | session/project.ts:84–104 | A | střední | jisté**
Průběžná uložení jdou za sebou přes řetěz slibů `st.pending = st.pending.then(run)`. Funkce `run` chytá chybu
zápisu, ale ne výjimku z `s.toast()` / `s.changed()` (ty volají všechny posluchače rozhraní). Jediná taková
výjimka řetěz trvale „otráví“: každé další `then(run)` se přeskočí, průběžné ukládání do konce sezení mlčky
nefunguje a `flushAutosave` před Nový / Otevřít vrací selhání.
Návrh: `st.pending = (st.pending ?? Promise.resolve()).catch(() => undefined).then(run)` a celé tělo `run`
dát do `try / catch`, které nastaví `st.failed`.

**04-3 | session/selection.ts:102–131, session/groups.ts:27–62 a 176–187, session/temporary.ts:22–25, session/move-selection.ts | B | střední | jisté**
Druhy vybraných prvků se vyjmenovávají ručně na šesti místech a seznamy se rozcházejí: `Selection.set` má 13
poziční parametrů (volající musí znát pořadí, `groups.ts:48–61` vkládá prázdná pole na 7. a 11. místo);
`selectedElements` (Skrýt / Izolovat) neobsahuje schodiště, zábradlí ani 2D kresbu, takže je nejde skrýt;
`drawnSince` (co se nakreslilo v režimu Upravit skupinu) neobsahuje schodiště a zábradlí, takže se do skupiny
nepřidají, ačkoli členy skupiny být mohou. Stejný vzorec jako 01-10.
Návrh: výběr jako jeden záznam `druh → id[]` s jedním seznamem druhů; `set` brát objekt místo pozic; pomocné
seznamy odvozovat z tabulky „pravidlo × typ prvku“ (základ 7).

**04-4 | session/sets.ts:19–45 | B | nízký | jisté**
Pouhé prohlížení zapisuje do modelu: otevření podlaží bez pracovního okna spustí `view.create`, přepnutí sady
spustí `view.setStyle` pro každé otevřené okno (víc kroků Zpět za jeden klik). Vzniknou kroky Zpět a hvězdička
„neuloženo“, aniž uživatel cokoli nakreslil; Ctrl+Z pak místo poslední úpravy vrátí přepnutí okna.
Návrh (k rozhodnutí uživatele): takové kroky sloučit do jednoho a označit jako „navigační“ (nepočítat do
neuložených změn), nebo je do historie nedávat.

**04-5 | session/group-watch.ts:25 | D | nízký | jisté**
Hláška „Změněno ve všech N instancích skupiny“ pozná nový krok podle toho, že historie narostla. Po dosažení
limitu 200 kroků délka už neroste a hláška se přestane ukazovat. Návrh: porovnávat poslední krok historie
(nebo počítadlo příkazů v editoru), ne délku.

**04-6 | session/slab-defaults.ts:21–31 | D | nízký | jisté**
Po Zpět nebo smazání typu se opraví jen zapamatovaný typ stěny a desky (`keepNewTypes`). Zapamatované typy
střechy, trámu, schodiště, zábradlí a vikýře v ostatních `*-defaults.ts` mohou ukazovat na typ, který už
neexistuje; nástroj pak skončí hláškou „typ neexistuje“. Návrh: jedna funkce, která po změně modelu projde
všechny zapamatované typy.

## Bez nálezů

`session.ts` (kromě velikosti 250 řádků, známé), `snap-cache.ts`, `tabs.ts`, `windows.ts`, `section-windows.ts`,
`screen.ts`, `screen-stored.ts` (čtení přes `readStored` s kontrolou tvaru), `hidden.ts`, `pick-cycle.ts`,
`member-pick.ts`, `group-actions.ts`, `window-state.ts`, `ui-state.ts`, `ui-scale.ts`, `frame-dialog.ts`
a volby nástrojů `*-defaults.ts`, `new-wall-*.ts`. Průběžná uložení se navzájem nepředbíhají (jdou za sebou),
cvičný projekt lekce se do úložiště neukládá (`ownModel`).
