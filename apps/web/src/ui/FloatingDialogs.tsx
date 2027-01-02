// Plovoucí dialogy nad aplikací (oprava podle uživatele 2026-11-30): editor typů, krov,
// priority, skupiny, měřítko, nastavení kót, nastavení zobrazení, nastavení podlaží. Kreslí se jednou v kořeni aplikace – nezávisle na tom, které okno pohledu
// je aktivní (půdorys, řez, nebo jen 3D), aby šly otevřít i z výběru ve 3D nebo v řezu.
import type { Session } from '../session/session.ts';
import { ChoiceDialog } from './ChoiceDialog.tsx';
import { DimensionSettingsDialog } from './dimension-settings/DimensionSettingsDialog.tsx';
import { DisplaySettingsDialog } from './display-settings/DisplaySettingsDialog.tsx';
import { Guard } from './guard/Guard.tsx';
import { GroupDialogs } from './GroupDialogs.tsx';
import { PrioritiesDialog } from './priorities/PrioritiesDialog.tsx';
import { RoofFrameDialog } from './roof-frame/RoofFrameDialog.tsx';
import { ScaleDialog } from './ScaleDialog.tsx';
import { RoomNumbersDialog } from './storeys/RoomNumbersDialog.tsx';
import { StoreySettingsDialog } from './storeys/StoreySettingsDialog.tsx';
import { WholeHouseDialog } from './layout/WholeHouseDialog.tsx';
import { TypeEditorDialog } from './type-editor/TypeEditorDialog.tsx';
import { useSession } from './use-session.ts';
import { PdfExportDialog } from './pdf-export/PdfExportDialog.tsx';
import { Organizer } from './sheet/Organizer.tsx';
import { DxfImportDialog } from './library/dxf/DxfImportDialog.tsx';
import { UnderWallsDialog } from './footing/UnderWallsDialog.tsx';
import { LibraryDialog } from './library/LibraryDialog.tsx';
import { AddDialog } from './site/AddDialog.tsx';
import { CheckDialog } from './site/CheckDialog.tsx';
import { LimitsDialog } from './site/LimitsDialog.tsx';
import { BackupsDialog } from './project/BackupsDialog.tsx';
import { BackupSettingsDialog } from './project/BackupSettingsDialog.tsx';
import { TableLookDialog } from './table-look/TableLookDialog.tsx';
import { TerrainDialog } from './terrain/TerrainDialog.tsx';

export function FloatingDialogs({ s }: { s: Session }) {
  useSession(s);
  return (
    <>
      <Guard name="Měřítko" floating>
        <ScaleDialog s={s} />
      </Guard>
      <Guard name="Knihovna" floating>
        <LibraryDialog s={s} />
        <DxfImportDialog s={s} />
      </Guard>
      <Guard name="Skupiny" floating>
        <GroupDialogs s={s} />
      </Guard>
      <Guard name="Editor typů" floating>
        <TypeEditorDialog s={s} />
      </Guard>
      <Guard name="Priority spojování" floating>
        <PrioritiesDialog s={s} />
      </Guard>
      <Guard name="Nastavení kót" floating>
        <DimensionSettingsDialog s={s} />
      </Guard>
      <Guard name="Vzhled výkazu" floating>
        <TableLookDialog s={s} />
      </Guard>
      <Guard name="Nastavení zobrazení" floating>
        <DisplaySettingsDialog s={s} />
      </Guard>
      <Guard name="Nastavení podlaží" floating>
        <StoreySettingsDialog s={s} />
        <RoomNumbersDialog s={s} />
      </Guard>
      <Guard name="Celý dům" floating>
        <WholeHouseDialog s={s} />
      </Guard>
      <Guard name="Krov" floating>
        <RoofFrameDialog s={s} />
      </Guard>
      <Guard name="Organizátor" floating>
        <Organizer s={s} />
      </Guard>
      <Guard name="Vložit terén" floating>
        <TerrainDialog s={s} />
      </Guard>
      <Guard name="Podklady situace" floating>
        <AddDialog s={s} />
        <CheckDialog s={s} />
        <LimitsDialog s={s} />
      </Guard>
      <Guard name="Založit pod stěnami" floating>
        <UnderWallsDialog s={s} />
      </Guard>
      <Guard name="Export PDF" floating>
        <PdfExportDialog s={s} />
      </Guard>
      <Guard name="Zálohy" floating>
        <BackupsDialog s={s} />
        <BackupSettingsDialog s={s} />
      </Guard>
      <Guard name="Otázka" floating>
        <ChoiceDialog s={s} />
      </Guard>
    </>
  );
}
