// Horní lišta (revize rozhraní R2, schválená varianta A): BIM-light | Soubor ▾ | název projektu | Sada ▾ |
// Zpět / Znovu … Nastavení ▾. Sada okna a její nastavení jsou v jedné nabídce (SetMenu.tsx), motiv, podklad a velikost
// rozhraní v Nastavení (skupina Program).
import { CORE_NAME } from '@bim-light/core';
import { canRedo, canUndo, undoFloor } from '../../session/history.ts';
import { setLook } from '../../session/look.ts';
import { openPriorities } from '../../session/priorities-dialog.ts';
import { isDirty, projectTitle } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { canUndoStroke } from '../../session/stroke.ts';
import { UI_SIZES } from '../../session/ui-scale.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from '../display-settings/state.ts';
import { editedCabinet } from '../cabinet-editor/in-front.ts';
import { editedAssembly } from '../../session/assembly-editor.ts';
import { editedTemplate } from '../../session/template-editor.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';
import { SaveButton } from '../project/SaveButton.tsx';
import { BackupSettingsItem } from '../project/BackupSettingsDialog.tsx';
import { ProjectMenu } from '../project/ProjectMenu.tsx';
import { downloadProject, resetUi } from '../safe/rescue.ts';
import { openStoreySettings } from '../storeys/storey-actions.ts';
import { useSession } from '../use-session.ts';
import { AboutProjectItem, PanelModeItems } from '../side-panel/SettingsItems.tsx';
import { SetMenu } from './SetMenu.tsx';
import { DevLink, projectHint, ReleaseMark } from './top-bar-parts.tsx';

function ProgramItems({ s, close }: { s: Session; close: () => void }) {
  const dark = s.theme === 'dark';
  return (
    <>
      <MenuHead>Program</MenuHead>
      <PanelModeItems s={s} close={close} />
      <BackupSettingsItem s={s} close={close} />
      <MenuItem
        testid="theme-toggle"
        icon={dark ? 'sun' : 'moon'}
        label={dark ? 'Světlý motiv' : 'Tmavý motiv'}
        onClick={() => (
          close(),
          setLook(s, { theme: dark ? 'light' : 'dark', paper: dark ? 'light' : 'dark' })
        )}
      />
      <MenuItem
        testid="paper-toggle"
        icon="paper"
        label="Tmavý podklad výkresu"
        checked={s.paper === 'dark'}
        onClick={() => (close(), setLook(s, { paper: s.paper === 'dark' ? 'light' : 'dark' }))}
      />
      {UI_SIZES.map((o) => (
        <MenuItem
          key={o.id}
          testid={`ui-size-${o.id}`}
          label={`Velikost rozhraní: ${o.label}`}
          checked={s.uiSize === o.id}
          onClick={() => (close(), setLook(s, { size: o.id }))}
        />
      ))}
      <MenuSep />
      <MenuItem
        testid="settings-reset-ui"
        label="Obnovit rozhraní"
        title="Smaže uložené nastavení rozhraní (panely, motiv, velikost, okna); projekty a model zůstanou"
        onClick={() => {
          close();
          if (window.confirm('Obnovit výchozí rozhraní? Projekty a rozpracovaný model zůstanou.')) resetUi(s);
        }}
      />
      <MenuItem
        testid="settings-download"
        label="Stáhnout projekt (záchrana)"
        onClick={() => (close(), downloadProject(s))}
      />
    </>
  );
}

/** Nastavení ▾: skupina Projekt (podlaží, kóty, zobrazení, priority) a Program (vzhled, záchrana, vývoj). */
function SettingsMenu({ s }: { s: Session }) {
  return (
    <Dropdown
      right
      class="btn"
      testid="settings-open"
      title="Nastavení projektu a programu"
      button="Nastavení ▾"
    >
      {(close) => (
        <>
          <MenuHead>Projekt</MenuHead>
          <AboutProjectItem s={s} close={close} />
          <MenuItem
            testid="settings-storeys"
            label="Podlaží…"
            onClick={() => (close(), openStoreySettings(s))}
          />
          <MenuItem
            testid="settings-dimensions"
            label="Kóty…"
            onClick={() => (close(), openDimensionSettings(s))}
          />
          <MenuItem
            testid="settings-display"
            label="Zobrazení…"
            onClick={() => (close(), openDisplaySettings(s))}
          />
          <MenuItem
            testid="settings-priorities"
            label="Priority spojování…"
            onClick={() => (close(), openPriorities(s))}
          />
          <MenuSep />
          <ProgramItems s={s} close={close} />
          <MenuSep />
          <MenuHead>Pro vývoj</MenuHead>
          <DevLink
            testid="settings-gallery"
            href="#galerie"
            label="Galerie napojení"
            title=""
            close={close}
          />
          <DevLink testid="settings-icons" href="#ikony" label="Galerie ikon" title="" close={close} />
        </>
      )}
    </Dropdown>
  );
}

export function TopBar({ s }: { s: Session }) {
  useSession(s);
  return (
    <header class="appbar top-bar" data-testid="appbar">
      <span class="brand" title={CORE_NAME}>
        BIM-light
      </span>
      <span data-testid="core-name" hidden>
        {CORE_NAME}
      </span>
      <ReleaseMark />
      <ProjectMenu s={s} />
      <SaveButton s={s} />
      <span class="project" data-testid="project-title" title={`${projectTitle(s)}\n${projectHint(s)}`}>
        {projectTitle(s)}
        {isDirty(s) && <span title="Neuložené změny">&nbsp;*</span>}
      </span>
      {!editedCabinet(s) && !editedAssembly(s) && !editedTemplate(s) && <SetMenu s={s} />}
      <span class="spacer" />
      <div class="tool-group">
        <IconButton
          icon="undo"
          label="Zpět"
          shortcut="Ctrl+Z"
          testid="undo"
          disabled={!canUndo(s) && !canUndoStroke(s, undoFloor(s))}
          onClick={() => s.undo()}
        />
        <IconButton
          icon="redo"
          label="Znovu"
          shortcut="Ctrl+Y"
          testid="redo"
          disabled={!canRedo(s)}
          onClick={() => s.redo()}
        />
      </div>
      {/* R3: Nábytek je v paletě (rodina Nábytek, Knihovna nábytku…). */}
      {/* R6: lekce jsou v Nápovědě vpravo (maketa nahoře ? nemá). */}
      <SettingsMenu s={s} />
    </header>
  );
}
