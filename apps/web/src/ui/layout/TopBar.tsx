// Horní lišta (revize rozhraní R2, schválená varianta A): BIM-light | Soubor ▾ | název projektu | Sada ▾ |
// Zpět / Znovu … Nastavení ▾. Sady (styly) a jejich nastavení jsou v jedné nabídce, motiv, podklad a velikost
// rozhraní v Nastavení (skupina Program). Nábytek a lekce zůstávají, než dostanou místo v R3 / R6.
import { CORE_NAME, isViewModified, styleOfView, switcherStyles } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { canRedo, canUndo, oneStep } from '../../session/history.ts';
import { setLook } from '../../session/look.ts';
import { openPriorities } from '../../session/priorities-dialog.ts';
import { isDirty, projectTitle } from '../../session/project.ts';
import { windowSection, windowSite } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { currentSet, switchSet } from '../../session/sets.ts';
import { UI_SIZES } from '../../session/ui-scale.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from '../display-settings/state.ts';
import { editedCabinet } from '../cabinet-editor/in-front.ts';
import { editedAssembly } from '../../session/assembly-editor.ts';
import { editedTemplate } from '../../session/template-editor.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';
import { LessonsDialog } from '../lessons/LessonsDialog.tsx';
import { SaveButton } from '../project/SaveButton.tsx';
import { BackupSettingsItem } from '../project/BackupSettingsDialog.tsx';
import { ProjectMenu } from '../project/ProjectMenu.tsx';
import { downloadProject, resetUi } from '../safe/rescue.ts';
import { openStoreySettings } from '../storeys/storey-actions.ts';
import { useSession } from '../use-session.ts';
import { flag } from '../../flags.ts';
import { AboutProjectItem, PanelModeItems } from '../side-panel/SettingsItems.tsx';
import { DevLink, projectHint, ReleaseMark } from './top-bar-parts.tsx';

/** Nová sada = kopie té, ve které se pracuje (příkaz style.create), a hned se do ní přepne. */
function newSet(s: Session) {
  const name = window.prompt('Název nové sady:', 'Nová sada')?.trim();
  if (!name) return;
  oneStep(s, 'Nová sada', () => {
    const r = s.run('style.create', { name, fromStyleId: currentSet(s) });
    const id = r.ok ? r.created[0] : undefined;
    if (id) switchSet(s, id);
  });
}

/** Sady zobrazení v nabídce Sada ▾ (skrytá aktuální sada se ukáže taky). */
function SetList({ s, set, close }: { s: Session; set: string; close: () => void }) {
  const d = s.model.display;
  const list = switcherStyles(d).concat(d.styles[set]?.hidden ? [d.styles[set]] : []);
  return (
    <>
      {list.map((st) => (
        <MenuItem
          key={st.id}
          testid={`style-${st.name}`}
          label={st.name}
          checked={st.id === set}
          title={`Pracovní okno podlaží v sadě ${st.name} (uložené pohledy se nemění)`}
          onClick={() => (close(), switchSet(s, st.id))}
        />
      ))}
    </>
  );
}

/** Sada ▾: sady zobrazení (styl pracovního okna), Vrátit ke stylu, Nastavení stylu, Nová sada. */
function SetMenu({ s }: { s: Session }) {
  const set = currentSet(s);
  const d = s.model.display;
  const sec = windowSection(s, s.active);
  const style = sec ? styleOfView(d, sec) : styleOfView(d, s.view);
  const modified = !sec && !windowSite(s, s.active) && isViewModified(s.view);
  const face = (
    <>
      <span class="muted">Sada</span> <b data-testid="set-name">{d.styles[set]?.name ?? style.name}</b>
      {modified && <span title="Pohled je proti stylu upravený"> *</span>} ▾
      <span data-testid="style-state" hidden>
        {sec ? `řez: ${sec.name} · ` : s.view.saved ? `pohled: ${s.view.name} · ` : ''}styl: {style.name}
        {modified ? ' (upraveno)' : ''}
      </span>
    </>
  );
  return (
    <Dropdown
      class="btn tb-set"
      testid="set-open"
      title={`Sada zobrazení pracovního okna${sec ? ` (řez ${sec.name})` : ''}: ${style.name}`}
      button={face}
    >
      {(close) => (
        <>
          <SetList s={s} set={set} close={close} />
          <MenuSep />
          {modified && (
            <MenuItem
              testid="style-reset"
              label="Vrátit pohled ke stylu"
              onClick={() => (close(), s.run('view.resetToStyle', { viewId: s.view.id }))}
            />
          )}
          <MenuItem
            testid="style-settings"
            icon="settings"
            label="Nastavení stylu…"
            title="Podrobnost, čáry, kóty, vrstvy, přepisy"
            onClick={() => (close(), openDisplaySettings(s))}
          />
          <MenuItem testid="set-new" label="Nová sada…" onClick={() => (close(), newSet(s))} />
        </>
      )}
    </Dropdown>
  );
}

function ProgramItems({ s, close }: { s: Session; close: () => void }) {
  const dark = s.theme === 'dark';
  return (
    <>
      <MenuHead>Program</MenuHead>
      {flag('rozhrani-sekce') && <PanelModeItems s={s} close={close} />}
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
          {flag('rozhrani-sekce') && <AboutProjectItem s={s} close={close} />}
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

function LessonsButton({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="help" label="Průvodní lekce" testid="lessons-open" onClick={() => setOpen(true)} />
      {open && <LessonsDialog s={s} onClose={() => setOpen(false)} />}
    </>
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
          disabled={!canUndo(s)}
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
      {/* R6: s přepínačem rozhrani-sekce jsou lekce v Nápovědě vpravo (maketa nahoře ? nemá). */}
      {!flag('rozhrani-sekce') && <LessonsButton s={s} />}
      <SettingsMenu s={s} />
    </header>
  );
}
