// Společné kroky testů panelu trámů (docs/maketa-panel-tramu.md): prvek nového trámu, sekce panelu, metoda.
import { expect, type Page } from './base.ts';

/** Nástroj Trám: dlaždice prvku (pozednice, vaznice, sloupek…). */
export async function newBeamRole(page: Page, role: string) {
  const tile = page.getByTestId(`new-beam-role-${role}`);
  await tile.click();
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
}

/** Rozbalí sekci panelu trámů, když je sbalená. */
export async function beamSection(page: Page, id: string) {
  const head = page.getByTestId(`fp-sec-${id}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}

/** Metoda umístění v tomto okně nejde (dlaždice je čárkovaná). */
export const methodDisabled = async (page: Page, method: string) =>
  (await page.getByTestId(`beam-method-${method}`).getAttribute('aria-disabled')) === 'true';
