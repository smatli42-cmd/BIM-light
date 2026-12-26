// Cíle ručního umístění: panel s vlastní mírou, sedák a opěrák mezi skříně, panel na stěnu za kusem, předmět z knihovny a el.
// zásuvka v boku. Klik vezme věc do ruky, další klik v kresbě ji položí (session/item-place-tool.ts).
import { assemblyOfMember } from '@bim-light/core';
import { openAssemblyEditor } from '../../session/assembly-editor.ts';
import { holdSoft } from '../../session/assembly-soft.ts';
import { faceBehind } from '../item-place/face-names.ts';
import { draftFace, panelDraft, placeToolOf, setPanelDraft } from '../../session/item-place-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { takePanel, takePart, takeSeat } from '../item-place/take.ts';
import type { Ctx, Target, Targets } from './targets.ts';

/** Druhé kliknutí na tutéž dlaždici nástroj odloží. */
const tool = (tile: string, run: (x: Ctx) => void): Target => ({
  on: ({ c }) => placeToolOf(c.id)?.tile === tile,
  run,
});

const seat = (tile: 'sedakMezi' | 'operakMezi', pose: 'seat' | 'back') =>
  tool(tile, ({ s, c }) => {
    const a = assemblyOfMember(s.model, c.id);
    // Sedák patří sestavě: kus ze sestavy ji otevře, volný kus nabídne spojení až klikem do mezery.
    if (a) {
      openAssemblyEditor(s, a.id);
      holdSoft(a, c.id);
    }
    takeSeat(s, c, tile, pose);
  });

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
  panelZed: tool('panelZed', ({ s, c }) => takePanel(s, c, faceBehind(c.id), 'panelZed')),
  zasBok: tool('zasBok', ({ s, c }) => takePart(s, c, 'powerBlock', 'zasBok')),
  predmet: { run: ({ s, c }) => openMenuPage(s, c, 'predmety', 'pridat') },
};
