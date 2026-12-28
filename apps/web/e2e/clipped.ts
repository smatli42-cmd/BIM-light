// Hledání uříznutých textů v rozhraní (revize rozhraní R8): text, který přesahuje první rodič, co ho ořezává,
// a nejde k němu dojet posuvníkem. Text zkrácený třemi tečkami je v pořádku, jen když ho celý řekne bublina.
import type { Page } from './base.ts';

export interface Clipped {
  readonly text: string;
  readonly where: string;
  /** Kolik px textu chybí. */
  readonly px: number;
  readonly why: 'uříznuto' | 'tři tečky bez bubliny' | 'mimo okno';
}

/** Uříznuté texty na stránce; `root` = selektor části, kterou projít, `skip` = části, které vynechat. */
export function clippedTexts(page: Page, root = 'body', skip = 'script'): Promise<Clipped[]> {
  return page.evaluate(
    ([sel, without]) => {
      const TOL = 1.5;
      const out: Clipped[] = [];
      type Clipped = {
        text: string;
        where: string;
        px: number;
        why: 'uříznuto' | 'tři tečky bez bubliny' | 'mimo okno';
      };
      const name = (e: Element | null): string => {
        const parts: string[] = [];
        for (let x = e; x && parts.length < 4; x = x.parentElement) {
          const id = x.getAttribute('data-testid');
          const cls = typeof x.className === 'string' ? x.className.trim().split(/\s+/)[0] : '';
          parts.unshift(id ? `[${id}]` : `${x.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`);
          if (id) break;
        }
        return parts.join(' > ');
      };
      const told = (e: Element, text: string) => {
        for (let x: Element | null = e; x; x = x.parentElement) {
          const t = `${x.getAttribute('title') ?? ''} ${x.getAttribute('aria-label') ?? ''}`;
          if (t.includes(text)) return true;
        }
        return false;
      };
      for (const base of document.querySelectorAll(sel as string)) {
        const walk = document.createTreeWalker(base, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const text = (n.textContent ?? '').trim();
          const el = n.parentElement;
          if (text.length < 2 || !el || el.closest(`svg, script, style, option, textarea, ${without}`))
            continue;
          if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
          const r = document.createRange();
          r.selectNodeContents(n);
          const b = r.getBoundingClientRect();
          if (b.width < 2 || b.height < 2) continue;
          let done = false;
          for (let p: Element | null = el; p && !done; p = p.parentElement) {
            const s = getComputedStyle(p);
            if (s.display === 'inline' || s.display === 'contents') continue;
            const c = p.getBoundingClientRect();
            const scrollX = /auto|scroll/.test(s.overflowX);
            const scrollY = /auto|scroll/.test(s.overflowY);
            const hideX = /hidden|clip/.test(s.overflowX);
            const hideY = /hidden|clip/.test(s.overflowY);
            const dx = Math.max(b.right - c.right, c.left - b.left);
            const dy = Math.max(b.bottom - c.bottom, c.top - b.top);
            if (hideX && dx > TOL) {
              // Celý prvek mimo (sbalený panel) není uříznutý text.
              if (b.left >= c.right || b.right <= c.left) break;
              // Na pružném nebo mřížkovém rodiči tečky nefungují – text by se uřízl.
              const dots = s.textOverflow === 'ellipsis' && !/flex|grid/.test(s.display);
              if (!dots) out.push({ text, where: name(el), px: Math.round(dx), why: 'uříznuto' });
              else if (!told(el, text))
                out.push({ text, where: name(el), px: Math.round(dx), why: 'tři tečky bez bubliny' });
              done = true;
            } else if (hideY && dy > b.height * 0.25 && b.top < c.bottom && b.bottom > c.top) {
              out.push({ text, where: name(el), px: Math.round(dy), why: 'uříznuto' });
              done = true;
            }
            if (scrollX || scrollY) done = true;
            if (s.position === 'fixed') break;
          }
          if (!done && (b.right > innerWidth + TOL || b.left < -TOL || b.bottom > innerHeight + TOL))
            out.push({ text, where: name(el), px: Math.round(b.right - innerWidth), why: 'mimo okno' });
        }
      }
      return out;
    },
    [root, skip],
  );
}
