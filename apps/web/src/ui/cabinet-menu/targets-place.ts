// Cíle ručního umístění: panel s vlastní mírou, sedák a opěrák mezi skříně, panel na stěnu, předmět z knihovny a el.
// zásuvka v boku. Klik vezme věc do ruky, další klik v kresbě ji položí (session/item-place-tool.ts).
import { wallList } from '../item-place/walls.ts';
import { faceOfWall } from '../item-place/face-names.ts';
import { draftFace, panelDraft, placeToolOf, setPanelDraft } from '../../session/item-place-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { takePanel, takePart, takeSeat } from '../item-place/take.ts';
import type { Ctx, Target, Targets } from './targets.ts';

const NO_WALL = 'U tohohle kusu není žádná stěna místnosti.';

/** Druhé kliknutí na tutéž dlaždici nástroj odloží. */
const tool = (tile: string, run: (x: Ctx) => void): Target => ({
  on: ({ c }) => placeToolOf(c.id)?.tile === tile,
  run,
});

const seat = (tile: 'sedakMezi' | 'operakMezi', pose: 'seat' | 'back') =>
  tool(tile, (x) => takeSeat(x.s, x.c, tile, pose));

const whole = (v: boolean): Target => ({
  on: ({ s }) => panelDraft(s).whole === v,
  run: ({ s, c }) => {
    setPanelDraft(s, { whole: v });
    if (!v) openMenuPage(s, c, 'calouneni', 'pridat');
    if (!v) takePanel(s, c, draftFace(s, c.id));
  },
});

export const PLACE_TARGETS: Targets = {
  calDeska: whole(true),
  calPanel: whole(false),
  sedakMezi: seat('sedakMezi', 'seat'),
  operakMezi: seat('operakMezi', 'back'),
  panelZed: tool('panelZed', ({ s, c }) => {
    const wall = wallList(s.model, c)[0];
    const face = wall && faceOfWall(s.model, c, wall.id);
    if (!face) return s.toast(NO_WALL, 'bad');
    takePanel(s, c, face, 'panelZed');
  }),
  zasBok: tool('zasBok', ({ s, c }) => takePart(s, c, 'powerBlock', 'zasBok')),
  predmet: { run: ({ s, c }) => openMenuPage(s, c, 'predmety', 'pridat') },
};
