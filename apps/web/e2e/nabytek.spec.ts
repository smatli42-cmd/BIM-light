// Prohlížečové testy nábytku N1a (navrh-nabytek-na-miru 4, N1; pokyn uživatele 2026-12-10): prázdný korpus
// z přehledu Nový kus nábytku, výběr klikem, info box skříně a dílce, Zpět; scéna nabytek.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, px, run } from './helpers.ts';
import { addFn, frontPoint, more, openFlag, openNew, setRow, tool } from './nabytek-helpers.ts';

interface CabinetRow {
  id: string;
  mark: string;
  position: { x: number; y: number };
  size: { width: number; height: number; depth: number };
  boards: { id: string; role: string; name: string; x: number; y: number; length: number; width: number }[];
}

const cabinets = (page: Page) =>
  page.evaluate(() => window.__bim!.query('cabinet.list', {})) as Promise<CabinetRow[]>;

test('navrh-nabytek-na-miru 4 / N1: Prázdný korpus z přehledu – klik vloží korpus, výběr klikem, označení, Ctrl+Z', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await openNew(page);
  await tool(page, 'cm-new-d_prazdny');
  await clickAt(page, 0, 0);
  await expect.poll(async () => (await cabinets(page)).length).toBe(1);
  const [c] = await cabinets(page);
  expect(c?.size).toEqual({ width: 800, height: 2000, depth: 600 });
  // Připomínka uživatele 2026-12-11 / 3: výchozí prázdný korpus – dvířka, police a zásuvky přidá editor.
  expect(c?.boards.filter((b) => b.role === 'door')).toHaveLength(0);
  // Vložený kus otevře svůj editor; vlastnosti v projektu ukáže klik v půdorysu.
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  await page.getByRole('tab', { name: '1.NP' }).click();
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await clickAt(page, c!.position.x + 400, c!.position.y + 300);
  await expect
    .poll(() => page.evaluate(() => window.__bim!.selection().kinds['cabinetIds']))
    .toEqual([c?.id]);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  await page.getByTestId('cabinet-mark').fill('A7');
  await page.getByTestId('cabinet-mark').press('Enter');
  await expect.poll(async () => (await cabinets(page))[0]?.mark).toBe('A7');
  await page.getByTestId(`cabinet-board-${c!.boards[0]!.id}`).click();
  await expect(page.getByTestId('cabinet-board')).toBeVisible();
  // Klávesy výkresu platí, když fokus není v poli info boxu.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  // I1c (STAV-interier, Rozhodl Code 1): nová skříň dostane automatické označení A01, Zpět vrátí to.
  await expect.poll(async () => (await cabinets(page))[0]?.mark).toBe('A01');
});

test('navrh-nabytek-na-miru 4 / N1: scéna nabytek – skříň 820 × 1500 × 280 u štítu a skříň pod šikminou', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=nabytek');
  await expect.poll(async () => (await cabinets(page)).length).toBe(2);
  const a14 = (await cabinets(page)).find((c) => c.mark === 'A14');
  expect(a14?.size).toEqual({ width: 820, height: 1500, depth: 280 });
});

test('navrh-nabytek-na-miru 4 / N1b: dílec – zvýraznění, tažení hrany úchopem, přidání, smazání, seznam dílců', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 800,
    height: 2000,
    depth: 600,
    shelves: 1,
  });
  let [c] = await cabinets(page);
  // Bez stěny je bod příkazu levý přední roh skříně.
  await clickAt(page, 400, 300);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  await expect(page.getByTestId('cabinet-parts')).toContainText('korpus');
  // Police (vodorovná): úchop pravé hrany (lokální x = x + délka, natočení 0) táhnout o 100 mm doleva.
  const shelf = c!.boards.find((b) => b.name === 'police 1')!;
  await page.getByTestId(`cabinet-board-${shelf.id}`).click();
  const g = { x: c!.position.x + shelf.x + shelf.length, y: c!.position.y + shelf.y + shelf.width / 2 };
  await dragPx(page, await px(page, g.x, g.y), await px(page, g.x - 100, g.y));
  // Bod se přichytává (krok 10 mm), délka se změní o ~100 mm; levá hrana stojí.
  await expect
    .poll(async () => {
      const b = (await cabinets(page))[0]!.boards.find((x) => x.id === shelf.id)!;
      return b.x === shelf.x && Math.abs(b.length - (shelf.length - 100)) <= 10;
    })
    .toBe(true);
  await page.getByTestId('cabinet-board-add').click();
  await expect.poll(async () => (await cabinets(page))[0]!.boards.length).toBe(c!.boards.length + 1);
  [c] = await cabinets(page);
  await page.getByTestId('cabinet-board-delete').click();
  await expect.poll(async () => (await cabinets(page))[0]!.boards.length).toBe(c!.boards.length - 1);
});

test('nábytek – šikmina (připomínka 2026-12-11): zámek ruční šikminy, zaklopení v seznamu dílců, odemknutí', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 800,
    height: 2000,
    depth: 600,
  });
  await clickAt(page, 400, 300);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  await expect(page.getByTestId('cabinet-slope-angle')).toHaveCount(0);
  await page.getByTestId('cabinet-slope-lock').check();
  await expect(page.getByTestId('cabinet-slope-angle')).toBeVisible();
  await page.getByTestId('cabinet-slope-height').fill('1200');
  await page.getByTestId('cabinet-slope-height').press('Enter');
  await expect(page.getByTestId('cabinet-parts')).toContainText('zaklopení');
  await page.getByTestId('cabinet-slope-lock').uncheck();
  await expect(page.getByTestId('cabinet-parts')).not.toContainText('zaklopení');
  // Zpět jde z výkresu, ne ze zaškrtávátka (fokus v poli klávesy výkresu nebere).
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('cabinet-parts')).toContainText('zaklopení');
});

test('navrh-editor-skrine E1: tlačítko Upravit v editoru – záložka okna, čelo + malé pohledy, klik vybere dílec, prohození', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 800,
    height: 2000,
    depth: 600,
    doors: 2,
  });
  await clickAt(page, 400, 300);
  await page.getByTestId('cabinet-open-editor').click();
  // R7 A: záhlaví nese název velkého pohledu, skříň pojmenovává panel vlevo.
  await expect(page.getByTestId('cab-editor-title')).toHaveText('Čelo');
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
  const win = page.getByTestId('window');
  // Připomínka uživatele 2026-12-11 / 7 (R7 A): seznam dílců s počtem otevře nabídka Další ▾, záhlaví ho zavře.
  const bar = win.getByTestId('cab-editor-parts');
  await expect(bar).toHaveCount(0);
  await more(page, 'cab-editor-parts-open');
  await expect(bar).toContainText('dílců');
  await expect(win.getByTestId('cabinet-parts')).toBeVisible();
  await win.getByTestId('cab-parts-toggle').click();
  await expect(bar).toHaveCount(0);
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  // Klik do čela vybere přihrádku (navrh-editor-skrine 2.3); dílec se vybírá v řezu.
  const box = (await main.boundingBox())!;
  const left = await frontPoint(page, 200, 1000);
  await page.mouse.click(left.x, left.y);
  const pic = win.getByTestId('cab-editor-pic');
  // Nedělená skříň s párem dvířek má jedinou přihrádku – kořen.
  await expect(pic).toHaveAttribute('data-picked', '[[]]');
  await page.getByTestId('cab-editor-small-section').click();
  await expect(page.getByTestId('cab-editor-small-front')).toBeVisible();
  // Velký pohled je teď řez (R7 A: název velkého pohledu v záhlaví).
  await expect(page.getByTestId('cab-editor-title')).toHaveText('Řez – pohled doleva');
  // V řezu nejsou přihrádky k výběru, klik vybere dílec; panel ukáže dílec (drobeček zpět na skříň, dekor).
  // Nové plátno řezu přijímá myš, až když se vykreslí (data-local); do té doby v panelu zůstává přihrádka.
  await expect(main).toHaveAttribute('data-local', /\[/);
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(win.getByTestId('cm-title')).toHaveText('Bok levý');
  await expect(win.getByTestId('cm-crumb')).toBeVisible();
  await tool(page, 'cm-tab-nastavit');
  await expect(win.getByTestId('cab-editor-props')).toContainText('Dekor');
});

test('navrh-editor-skrine E2: přihrádky – rozdělit svisle, světlost 400 ve vlastnostech přihrádky, dvířka vpravo, pant vložený, zásuvky, Tab, info box jen odkáže', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const win = page.getByTestId('window');
  // R7 A: s otevřeným editorem se Vlastnosti (info box) skryjí, vše je v panelu skříně.
  await expect(page.getByTestId('infobox')).toHaveCount(0);
  const pic = win.getByTestId('cab-editor-pic');
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(5);
  const put = async (x: number) => {
    const p = await frontPoint(page, x, 1000);
    await page.mouse.move(p.x, p.y, { steps: 3 });
    await page.mouse.click(p.x, p.y);
  };
  await put(500);
  // Příčka obrázkem: klik do přihrádky ji vloží na místo náhledu.
  await tool(page, 'cm-place-pricka');
  await put(500);
  type Sp = { spaces: { path: number[]; width: number; front: string }[] };
  const spaces = () =>
    page.evaluate((cabinetId) => window.__bim!.query('cabinet.spaces', { cabinetId }), id) as Promise<Sp>;
  await expect.poll(async () => (await spaces()).spaces.length).toBe(2);
  // Světlost prvního sloupce ve vlastnostech přihrádky (kóty po přihrádkách nejsou – rozhodnutí uživatele 2026-12-11 – 5).
  await put(200);
  await expect(pic).toHaveAttribute('data-picked', '[[0]]');
  await tool(page, 'cm-tab-nastavit');
  await win.getByTestId('cm-clear-w').fill('400');
  await win.getByTestId('cm-clear-w').press('Enter');
  await expect.poll(async () => (await spaces()).spaces.map((x) => x.width)).toContain(400);
  // Pravá přihrádka: dvířka; Tab vybere celé dělení (nadřazené).
  await put(700);
  await tool(page, 'cm-tab-pridat');
  await tool(page, 'cm-group-cela');
  await tool(page, 'cm-fn-dvP');
  await expect.poll(async () => (await spaces()).spaces[1]?.front).toBe('door');
  // Připomínka uživatele 2026-12-11 / 2: pant vložený – dvířka mezi bokem a příčkou se spárou.
  await tool(page, 'cm-unpick');
  await addFn(page, 'vzhled', 'pantV');
  const doorEnd = async () => {
    const c = (await cabinets(page)).find((x) => x.id === id);
    const d = c?.boards.find((b) => b.role === 'door');
    return d && d.x + d.length;
  };
  await expect.poll(doorEnd).toBe(1000 - 18 - 3);
  // Připomínka 5: zásuvky místo dvířek, + přidá po jedné.
  await tool(page, 'cm-back');
  await put(700);
  await tool(page, 'cm-group-cela');
  await tool(page, 'cm-fn-zasuvky');
  const drawers = async () =>
    (await cabinets(page)).find((x) => x.id === id)!.boards.filter((b) => b.role === 'drawerFront').length;
  await expect.poll(drawers).toBeGreaterThan(0);
  const n = await drawers();
  await tool(page, 'cm-drawers-plus');
  await expect.poll(drawers).toBe(n + 1);
  // Ctrl + klik do levé přihrádky (světlost 400 od levého boku) ji přidá k výběru.
  const left = await frontPoint(page, 200, 1000);
  await page.keyboard.down('Control');
  await page.mouse.click(left.x, left.y);
  await page.keyboard.up('Control');
  await expect(pic).toHaveAttribute('data-picked', /^\[\[[01]\],\[[01]\]\]$/);
  // Po jedné (připomínka uživatele 2026-12-12): klik = jedna police v přihrádce, kam se kliklo.
  await tool(page, 'cm-back');
  await tool(page, 'cm-place-policeN');
  await put(200);
  await expect.poll(async () => (await spaces()).spaces[0]?.front).toBe('none');
  await expect
    .poll(
      async () =>
        (await cabinets(page)).find((x) => x.id === id)?.boards.filter((b) => b.role === 'shelfAdjustable')
          .length,
    )
    .toBe(1);
  const free = await frontPoint(page, 200, 400);
  await page.mouse.click(free.x, free.y);
  await main.focus();
  await page.keyboard.press('Tab');
  // Celé dělení (nadřazené) = kořen skříně.
  await expect(pic).toHaveAttribute('data-picked', '[[]]');
});

test('připomínky uživatele 2026-12-11 / 3: řez v půdorysu editoru jde tahem posunout, Zpět', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('cab-editor-small-plan').click();
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(() => main.getAttribute('data-cut')).not.toBeNull();
  const [cx, cy] = JSON.parse((await main.getAttribute('data-cut'))!) as [number, number];
  const box = (await main.boundingBox())!;
  const cut = () => page.evaluate((cid) => window.__bim!.model().cabinets[cid as string]?.editorCut, id);
  // Tah doleva (přichycení ke středům přihrádek hlídá test jádra editor-view).
  await page.mouse.move(box.x + cx, box.y + cy);
  await page.mouse.down();
  for (let dx = 0; dx <= 60; dx += 10) await page.mouse.move(box.x + cx - dx, box.y + cy);
  await page.mouse.up();
  await expect.poll(cut).toBeDefined();
  const moved = (await cut())!;
  expect(moved).toBeLessThan(500);
  // Zpět vrátí řez na střed (klávesy výkresu platí mimo pole).
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(cut).toBeUndefined();
  // Ctrl+Shift+Z = Znovu (kontrola rozdílu).
  await page.keyboard.press('Control+Shift+z');
  await expect.poll(cut).toBeDefined();
  // Delete bez výběru nemaže nic (kontrola rozdílu).
  const boards = () =>
    page.evaluate((cid) => window.__bim!.model().cabinets[cid as string]!.boards.length, id);
  const count = await boards();
  await page.keyboard.press('Escape');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Delete');
  expect(await boards()).toBe(count);
});

test('připomínky uživatele 2026-12-11 / 4: vlastní kóta v editoru – tři kliky, výběr číslem, Delete, Zpět', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const dims = () =>
    page.evaluate((cid) => window.__bim!.model().cabinets[cid as string]?.dims?.length ?? 0, id);
  await setRow(page, 'vykres');
  await tool(page, 'cm-fn-kota');
  for (const [fx, fy] of [
    [0.35, 0.5],
    [0.65, 0.5],
    [0.65, 0.2],
  ] as const)
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  await expect.poll(dims).toBe(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const labels = JSON.parse((await main.getAttribute('data-dims'))!) as [number, number, number][];
  const [x, y] = labels[labels.length - 1]!;
  await page.mouse.click(box.x + x, box.y + y - 2);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Delete');
  await expect.poll(dims).toBe(0);
  await page.keyboard.press('Control+z');
  await expect.poll(dims).toBe(1);
});

test('navrh-editor-skrine E3: úchytky obrázkem – madlo, rozteč z řady, kování v seznamu dílců', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'left' });
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  // J5: úchytka je typ předmětu – název typu ukáže rozteč.
  const handle = () =>
    page.evaluate((cid) => {
      const b = window.__bim!;
      const sp = (
        b.query('cabinet.spaces', { cabinetId: cid }) as { spaces: { handle: { typeId?: string } | null }[] }
      ).spaces[0]?.handle;
      if (!sp) return null;
      return sp.typeId ? b.model().itemTypes[sp.typeId]?.name : 'push';
    }, id);
  await addFn(page, 'uchytky', 'uch_madlo');
  await expect.poll(handle).toBe('Madlo rozteč 160 mm');
  await tool(page, 'cm-handle-length-192');
  await expect.poll(handle).toBe('Madlo rozteč 192 mm');
  await more(page, 'cab-editor-parts-open');
  await expect(page.getByTestId('cabinet-fitting-1')).toContainText('Madlo rozteč 192 mm');
  await tool(page, 'cm-fn-uch_bez');
  await expect.poll(handle).toBeNull();
});
