// Společné kroky testů pro seznamy Projekt a Pohledy v Obsahu (docs/navrh-obsah.md): rozbalit skupiny,
// nabídka ⋯ řádku, + v Pohledech, filtr sady a skupiny uloženého pohledu v info boxu.
import type { Locator, Page } from './base.ts';

/** Rozbalí všechny skupiny, složky a kusy otevřené záložky. */
export async function expandAll(page: Page | Locator) {
  const closed = page.locator('.cl-list .cl-toggle[aria-expanded="false"]');
  while (await closed.count()) await closed.first().click();
}

/** Řádek seznamu podle celého názvu. */
export const listRow = (page: Page, name: string) =>
  page.locator('.cl-row', { has: page.locator(`[data-name="${name}"]`) }).first();

/** Okno Organizátoru se vším rozbaleným: sloupce a řádek ve sloupci podle celého názvu. */
export async function organizer(page: Page) {
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expandAll(org);
  const [project, views] = [org.getByTestId('org-col-project'), org.getByTestId('org-col-views')];
  const row = (col: Locator, name: string) => col.locator(`[data-name="${name}"]`).first();
  return { org, project, views, row };
}

/** Volba z nabídky ⋯ řádku. */
export async function rowMenu(page: Page, name: string, item: string) {
  await listRow(page, name).locator('.cl-more').click();
  await page.getByTestId(item).click();
}

/** + v záložce Pohledy: z okna, prázdný půdorys nebo situace. */
export async function newView(page: Page, kind: 'from-window' | 'blank' | 'site') {
  await page.getByTestId('view-new').click();
  await page.getByTestId(`view-new-${kind}`).click();
}

/** Filtr sady v nabídce „Dělit a filtrovat“; `all` = všechny sady. */
export async function filterSet(page: Page, set: string) {
  await page.getByTestId('cl-filter').click();
  await page.getByTestId(`cl-set-${set}`).click();
  await page.keyboard.press('Escape');
}

/** Rozbalí skupinu info boxu uloženého pohledu. */
export const viewGroup = (page: Page, title: 'Nastavení pohledu' | 'Úpravy pohledu') =>
  page.getByText(title, { exact: true }).click();
