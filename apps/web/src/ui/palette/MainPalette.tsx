// Paleta C v okně programu podle schválené makety (revize rozhraní R3, varianta B):
// v půdorysu, řezu a 3D Modelovat / Dokumentovat / Kreslit 2D, na výkrese Na výkres / Kreslit 2D. Nábytek
// přešel z horní lišty sem; Knihovna nábytku… otevře přehled Nový kus nábytku.
import { windowSheet } from '../../session/section-windows.ts';
import { openUnderWalls } from '../../session/footing-state.ts';
import { openFixtures } from '../../session/fixtures.ts';
import { openNewFurniture } from '../../session/new-furniture.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { openOrganizer, pick } from '../sheet/organizer-actions.ts';
import { WallTypePick } from '../layout/QuickPick.tsx';
import { useSession } from '../use-session.ts';
import { GroupPalette, type PalEntry } from './GroupPalette.tsx';
import { setEntries } from './main-entries.ts';
import { MODEL_SET, SHEET_SET } from './main-sets.ts';
import { terrainSelected } from '../../session/terrain-ui.ts';
import { openTerrain } from '../terrain/open.ts';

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
      hint: s.registry.get('foundation.createUnderWalls')?.description,
      disabled: is3DFocused(s),
      run: () => openUnderWalls(s),
    },
    'place-view': organizer,
    'place-table': organizer,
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
