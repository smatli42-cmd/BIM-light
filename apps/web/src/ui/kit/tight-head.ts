// Úzké záhlaví editoru: název pohledu zůstává celý, místo něj se zmenší tlačítka – z textu (`edh-label`) zbude ikona
// s popiskem při najetí. Měří se skutečné přetečení názvu, takže platí pro každý editor, název i velikost písma.
import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';

const TIGHT = 'edh-tight';

function fit(el: HTMLElement) {
  el.classList.remove(TIGHT);
  const box = el.querySelector<HTMLElement>('.edh-title');
  const title = box?.querySelector<HTMLElement>(':scope > strong');
  if (!box || !title) return;
  const cut = title.scrollWidth > title.clientWidth || box.scrollWidth > box.clientWidth;
  el.classList.toggle(TIGHT, cut);
}

export function useTightHead(head: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (head.current?.classList) fit(head.current);
  });
  useLayoutEffect(() => {
    const el = head.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fit(el));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
}
