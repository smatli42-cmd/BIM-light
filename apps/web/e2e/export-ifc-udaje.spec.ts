// Prohlížečový test: okno před exportem IFC (docs/akceptace-po-kontrolach-2026-12-30.md, A14). Údaje jsou vymyšlené.
import { readFileSync } from 'node:fs';
import { expect, test } from './base.ts';
import { open, room, run } from './helpers.ts';

test('návrhy 12-30 / A14: okno exportu napíše adresu a stavebníka; Zrušit nic nestáhne', async ({ page }) => {
  await open(page);
  await room(page);
  await run(page, 'project.setInfo', { values: { address: 'Smyšlená 12', clientName: 'Jan Vzorový' } });
  const asked: string[] = [];
  let downloads = 0;
  page.on('download', () => downloads++);
  const click = async () => {
    await page.getByTestId('project-menu').click();
    await page.getByTestId('export-ifc').click();
  };
  page.once('dialog', (d) => (asked.push(d.message()), void d.dismiss()));
  await click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('Adresa stavby: Smyšlená 12\nStavebník: Jan Vzorový');
  await expect(page.getByTestId('toast').filter({ hasText: 'Exportováno' })).toHaveCount(0);
  expect(downloads).toBe(0);

  page.once('dialog', (d) => void d.accept());
  const [file] = await Promise.all([page.waitForEvent('download'), click()]);
  expect(readFileSync((await file.path())!, 'utf8')).toContain('=IFCPOSTALADDRESS(');
});
