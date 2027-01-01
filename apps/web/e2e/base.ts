// Společný základ prohlížečových testů (revize 67-1): každý test po skončení selže, když stránka ohlásila
// chybu – nezachycená výjimka nebo odmítnutý slib (`pageerror`; aplikace je ukáže hláškou „Nastala chyba“,
// základ 35), nebo pád části rozhraní do hranice chyb (náhradní obsah „Část … narazila na chybu“). Bez toho
// test, který zrovna neověřuje dotčenou věc, projde i s chybou na stránce. Testy odolnosti, které chybu
// vyvolávají schválně, ji výslovně povolí: `pageErrors.allow(/text chyby/, 'proč')`.
import { expect, test as base, type Page } from '@playwright/test';

export { expect };
export type { Locator, Page } from '@playwright/test';

export interface PageErrors {
  /** Povolí chyby, jejichž text odpovídá vzoru (test je vyvolává schválně); `why` = důvod do zprávy. */
  allow(pattern: RegExp, why: string): void;
  /** Chyby zachycené doteď (i povolené). */
  readonly seen: readonly string[];
}

/** Zpráva hranice chyb v konzoli (ui/guard/Guard.tsx). */
const GUARD_LOG = /^\[část „/;
/** Prohlížeč něco zakázal (apps/web/csp.ts) nebo brána vynechala obrázek (ui/kit/svg-html.ts). */
const BLOCKED_LOG = /Content Security Policy|^\[obrázek\]/;

export const test = base.extend<{ pageErrors: PageErrors }>({
  pageErrors: [
    async ({ page }, use) => {
      const seen: string[] = [];
      const allowed: RegExp[] = [];
      page.on('pageerror', (e) => seen.push(`chyba stránky: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        if (GUARD_LOG.test(m.text())) seen.push(`hranice chyb: ${m.text()}`);
        if (BLOCKED_LOG.test(m.text())) seen.push(`zákaz cizího obsahu: ${m.text()}`);
      });
      // Po načtení se ukázka přiblíží na celý výkres až s dalším snímkem; klik spočítaný dřív by minul.
      const settled = () => page.waitForFunction(() => !window.__bim || window.__bim.opened());
      for (const name of ['goto', 'reload'] as const) {
        const load = page[name].bind(page) as (...a: unknown[]) => ReturnType<Page['goto']>;
        page[name] = async (...a: unknown[]) => {
          const response = await load(...a);
          await settled();
          return response;
        };
      }
      await use({ allow: (pattern) => void allowed.push(pattern), seen });
      // Co je na stránce vidět na konci testu (hláška žije jen pár sekund, proto i posluchače výše).
      if (!page.isClosed()) {
        const guards = page.getByTestId('guard-error');
        for (const g of await guards.all().catch(() => []))
          seen.push(`hranice chyb na stránce: ${(await g.getAttribute('data-part')) ?? '?'}`);
        const toasts = await page
          .getByTestId('toast')
          .allTextContents()
          .catch(() => []);
        for (const t of toasts) if (t.includes('Nastala chyba')) seen.push(`hláška: ${t}`);
      }
      const bad = seen.filter((text) => !allowed.some((r) => r.test(text)));
      expect(bad, 'Stránka během testu ohlásila chybu (revize 67-1)').toEqual([]);
    },
    { auto: true },
  ],
});
