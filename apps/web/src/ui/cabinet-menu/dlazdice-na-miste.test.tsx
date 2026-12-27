// Nález 27. 12. 2026: hláška o průhybu police a karta nástroje posunuly dlaždice, další klik pak trefil jinou věc.
// Před dlaždicí v panelu po kliknutí nesmí nic přibýt ani zmizet.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { assemblyPicks } from '../../session/assembly-editor.ts';
import { openAsmPage } from '../../session/assembly-menu.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { asmRig, type AsmPicked } from '../../testing/asm-rig.tsx';
import { menuRig, type Picked, type RigKind } from '../../testing/menu-rig.tsx';
import { El, installDom } from '../../testing/tiny-dom.ts';
import { ASM_CATALOG } from './assembly/catalog.ts';
import { CATALOG, menuKind } from './catalog.ts';

installDom();
// Výběr souboru z dlaždice (grafika) tady stačí, že nespadne.
Object.assign(document.body, { append: () => undefined });
Object.assign(El.prototype, { click: () => undefined });
const { MenuPanel } = await import('./MenuPanel.tsx');
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');
const P = 'průchod nábytkem 4: dlaždice zůstane na místě';

/** Hlava a rychlá lišta mají stálou výšku, jejich obsah nic neposune. */
const FIXED = /\bcm-(hd|lista)\b/;
/** Malé „−“ leží v rohu dlaždice a místo nezabírá. */
const OVER = /\bcm-mene\b/;

/** Co je v panelu před prvkem `id` (značky, třídy a texty); null = prvek v panelu není. */
function before(root: El, id: string): string[] | null {
  const out: string[] = [];
  const go = (n: El): boolean => {
    if (n.getAttribute?.('data-testid') === id) return true;
    const cls = n.getAttribute?.('class') ?? n.className ?? '';
    if (OVER.test(cls)) return false;
    out.push(`${n.getAttribute?.('data-testid') ?? n.localName} ${cls} ${n.data}`);
    if (FIXED.test(cls) || n.localName === 'button' || n.localName === 'svg') return false;
    return n.childNodes.some(go);
  };
  return go(root) ? out : null;
}

const tiles = (all: string[]) => [...new Set(all.filter((t) => t.startsWith('cm-fn-')))];

describe(P, () => {
  const kinds: [RigKind, Picked[]][] = [
    ['skrin', ['nic', 'prihradka', 'pricka', 'celo']],
    ['stul', ['nic']],
    ['police', ['nic']],
  ];
  for (const [kind, picks] of kinds)
    for (const pick of picks)
      it(`${P} – ${kind}, vybráno ${pick}: žádná hláška, karta ani řádek nad ni nepřibude`, () => {
        const moved: string[] = [];
        const probe = menuRig(MenuPanel, kind);
        for (const page of [null, ...CATALOG[menuKind(probe.c())]]) {
          probe.show(pick, 'pridat', page);
          for (const t of tiles(probe.ids())) {
            const r = menuRig(MenuPanel, kind);
            r.show(pick, 'pridat', page);
            const key = () => JSON.stringify([menuOf(r.c()).tab, menuOf(r.c()).page, menuOf(r.c()).pick]);
            const [was, at] = [before(r.root, t), key()];
            r.click(t);
            const now = before(r.root, t);
            if (key() === at && now && was && now.join('\n') !== was.join('\n'))
              moved.push(
                `${page} ${t}: -${was.filter((q) => !now.includes(q)).join(' / ')} +${now.filter((q) => !was.includes(q)).join(' / ')}`,
              );
          }
        }
        expect(moved).toEqual([]);
      }, 60_000);

  for (const pick of ['nic', 'kus'] as AsmPicked[])
    it(`${P} – sestava, vybráno ${pick}: karta nástroje nad ni nepřibude`, () => {
      const moved: string[] = [];
      const probe = asmRig(AssemblyMenu);
      for (const page of ASM_CATALOG) {
        probe.show(pick, 'pridat', page);
        for (const t of tiles(probe.ids())) {
          const r = asmRig(AssemblyMenu);
          r.show(pick, 'pridat', page);
          const picks = () => assemblyPicks(r.id).join();
          const [was, at] = [before(r.root, t), picks()];
          r.click(t);
          openAsmPage(r.s, r.a(), page);
          r.draw();
          // Jiný výběr = jiná nabídka.
          if (picks() !== at) continue;
          const now = before(r.root, t);
          if (r.ids().includes('cm-tool') && now && was && now.join('\n') !== was.join('\n'))
            moved.push(
              `${page} ${t}: -${was.filter((q) => !now.includes(q)).join(' / ')} +${now.filter((q) => !was.includes(q)).join(' / ')}`,
            );
        }
      }
      expect(moved).toEqual([]);
    }, 60_000);

  it(`${P}: dlouhá výsuvná police – hláška o průhybu je vidět pod dlaždicemi`, () => {
    const r = menuRig(MenuPanel);
    r.s.run('cabinet.mergeSpace', { cabinetId: r.id as Id, path: [] });
    r.show('nic', 'pridat', 'vnitrek');
    r.click('cm-fn-policeP');
    const all = r.ids();
    expect(all.indexOf('span-warnings')).toBeGreaterThan(all.indexOf('cm-fn-policeP'));
  });
});
