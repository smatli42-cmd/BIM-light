import { test } from './base.ts';
// DOČASNÁ diagnostika pádu CI (nemergovat): rozměry položek horní lišty na Linuxu.
test('diag lišta', async ({ page }) => {
  await page.goto('./?ukazka=nastaveni-kot');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().dimensions ?? {}).length > 0);
  const info = await page.evaluate(() => {
    const a = document.querySelector('.appbar')!;
    const out: string[] = [`vw=${innerWidth} sw=${a.scrollWidth} cw=${a.clientWidth}`];
    for (const el of Array.from(a.querySelectorAll(':scope > *, :scope > .style-switch > *'))) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      out.push(`${el.tagName}.${el.className}[${el.getAttribute('data-testid') ?? ''}] ${Math.round(r.left)}-${Math.round(r.right)}x${Math.round(r.height)} d=${cs.display} v=${cs.visibility}`);
    }
    const so = document.querySelector('[data-testid="settings-open"]')!;
    const r = so.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    out.push(`hit=${top?.tagName}.${(top as HTMLElement)?.className}[${top?.getAttribute('data-testid')}]`);
    return out.join(' || ');
  });
  throw new Error('DIAG ' + info);
});
