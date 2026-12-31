// Paleta C v okně programu podle schválené makety (revize rozhraní R3, varianta B):
// v půdorysu, řezu a 3D Modelovat / Dokumentovat / Kreslit 2D, na výkrese Na výkres / Kreslit 2D. Nábytek
// přešel z horní lišty sem; Knihovna nábytku… otevře přehled Nový kus nábytku.
import { windowSheet } from '../../session/section-windows.ts';
import { openUnderWalls } from '../../session/footing-state.ts';
import { openFixtures } from '../../session/fixtures.ts';
import { openNewFurniture } from '../../session/new-furniture.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { NOT_IN_3D } from '../../view3d/tool-3d.ts';
import { openOrganizer, pick } from '../sheet/organizer-actions.ts';
import { WallTypePick } from '../layout/QuickPick.tsx';
import { useSession } from '../use-session.ts';
import { GroupPalette, type PalEntry } from './GroupPalette.tsx';
import { setEntries } from './main-entries.ts';
import { MODEL_SET, SHEET_SET } from './main-sets.ts';
import { terrainSelected } from '../../session/terrain-ui.ts';
import { openTerrain } from '../terrain/open.ts';

/** Nástroj Kóta se zvoleným způsobem: jednotlivé líce, nebo celá stěna (návrhy 12-30 A7). */
function pickDimension(s: Session, pick: 'faces' | 'wall') {
  // Rozdělanou kótu stejným způsobem volba nezahodí.
  if (s.tool.id === 'dimension' && s.options.dimPick === pick) return;
  s.options.dimPick = pick;
  s.setTool('dimension');
  s.changed();
}

/** Položka nabídky Celá stěna. */
export const dimensionEntry = (s: Session, pick: 'wall'): Omit<PalEntry, 'icon'> => ({
  hint: is3DFocused(s) ? NOT_IN_3D : 'Řetěz celé stěny i s otvory: klik na stěnu, druhý klik ho položí',
  pressed: s.tool.id === 'dimension' && s.options.dimPick === pick,
  disabled: is3DFocused(s),
  run: () => pickDimension(s, pick),
});

/** Položka Kóta v téže nabídce; klik na samotnou ikonu nechá naposledy zvolený způsob. */
export const dimensionChoice = (s: Session): Pick<PalEntry, 'pressed' | 'choose'> => ({
  pressed: s.tool.id === 'dimension' && s.options.dimPick === 'faces',
  choose: () => pickDimension(s, 'faces'),
});

export function MainPalette({ s }: { s: Session }) {
  useSession(s);
  const sheet = windowSheet(s, s.active);
  const set = sheet ? SHEET_SET : MODEL_SET;
  // Umístit pohled / výkaz: Organizátor s otevřeným výkresem, pohled nebo výkaz se tam přetáhne.
  const organizer: Omit<PalEntry, 'icon'> = {
    hint: 'Otevře Organizátor; pohled nebo výkaz přetáhněte na výkres',
    run: () => {
      openOrganizer(s);
      if (sheet) pick(s, { sheetId: sheet.id });
    },
  };
  const tools = setEntries(s, set, {
    'furniture-lib': {
      hint: 'Přehled druhů s obrázky, Moje atypy a okno Knihovna',
      run: () => openNewFurniture(s),
    },
    'foundation-walls': {
      hint: 'Pasy pod všechny nosné stěny nejnižšího podlaží najednou',
      disabled: is3DFocused(s),
      run: () => openUnderWalls(s),
    },
    'place-view': organizer,
    'place-table': organizer,
    'dim-wall': dimensionEntry(s, 'wall'),
    terrain: {
      hint: s.model.site?.terrain ? 'Vybere terén' : 'Vloží terén, parcely a letecký snímek z ČÚZK',
      pressed: terrainSelected(s),
      run: () => openTerrain(s),
    },
  });
  const furniture = tools.get('tool-newFurniture');
  if (furniture)
    tools.set('tool-newFurniture', {
      ...furniture,
      hint: 'Skříně, stoly, sezení, pulty a vlastní kusy obrázkem',
      run: () => openNewFurniture(s),
    });
  const dimension = tools.get('tool-dimension');
  if (dimension) tools.set('tool-dimension', { ...dimension, ...dimensionChoice(s) });
  const fixture = tools.get('tool-fixture');
  if (fixture)
    tools.set('tool-fixture', {
      ...fixture,
      hint: 'Umyvadlo, WC, vana, dřez a radiátor ke stěně s mírou na osu',
      run: () => openFixtures(s),
    });
  const wall = tools.get('tool-wall');
  if (wall) tools.set('tool-wall', { ...wall, wrap: (b) => <WallTypePick s={s}>{b}</WallTypePick> });
  return (
    <GroupPalette label="Nástroje" testid="palette" select={set.select} groups={set.groups} tools={tools} />
  );
}
