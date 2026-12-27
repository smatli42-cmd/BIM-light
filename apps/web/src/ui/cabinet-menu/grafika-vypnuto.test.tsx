// Přepínač atyp-grafika vypnutý (atyp A6): menu grafiku nikde nenabízí, hotovou grafiku ale jde vybrat a upravit.
import { graphicsOf } from '@bim-light/core';
import { expect, it, vi } from 'vitest';
import { pickBoard } from '../../session/cabinet-board.ts';
import { menuRig, type Picked } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';

vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: (n: string) => n !== 'atyp-grafika',
}));
installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
const PICKS: readonly Picked[] = ['nic', 'pricka', 'police', 'bok', 'celo'];

it.each(PICKS)(`${A6}: bez přepínače není grafika v nabídce (%s)`, (what) => {
  const r = menuRig(MenuPanel);
  r.show(what, 'pridat');
  expect(r.ids().filter((x) => /grafika|-gr_/.test(x))).toEqual([]);
});

it(`${A6}: hotovou grafiku jde upravit i bez přepínače`, () => {
  const r = menuRig(MenuPanel);
  const door = r.c().boards.find((b) => b.role === 'door');
  r.s.run('cabinet.addGraphic', { cabinetId: r.id, host: door?.id, symbol: 'bio', height: 90 });
  pickBoard(r.s, r.id, `fit:${graphicsOf(r.c())[0]?.f.id}`);
  r.draw();
  expect(r.ids().some((x) => x.endsWith('-tech-print'))).toBe(true);
});
