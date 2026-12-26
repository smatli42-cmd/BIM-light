// Tlačítko „Uložit do knihovny…“: v hlavě editoru vypadalo jako šedé systémové, protože nemělo třídu .btn.
import { describe, expect, it } from 'vitest';
import { menuRig } from '../../testing/menu-rig.tsx';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { byId, installDom } from '../../testing/tiny-dom.ts';

installDom();
const { MenuPanel } = await import('../cabinet-menu/MenuPanel.tsx');

describe('STAV-nabytek-menu / Z-6: Uložit do knihovny…', () => {
  it('STAV-nabytek-menu / Z-6: je běžné tlačítko programu (.btn)', () => {
    const r = menuRig(MenuPanel);
    openMenuPage(r.s, r.c(), 'ulozit', 'nastavit');
    r.draw();
    const b = byId(r.root, 'cm-save-atyp');
    expect(b?.className || b?.getAttribute('class')).toBe('btn');
  });
});
