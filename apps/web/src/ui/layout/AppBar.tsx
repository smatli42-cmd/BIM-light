// A – horní lišta aplikace (koncepce rozhraní, část 2): název, nabídka Soubor (i export IFC) a název s hvězdičkou,
// sady zobrazení (styl aktivního okna), Zpět / Znovu, Nastavení (i galerie napojení), motiv a podklad výkresu.
import { CORE_NAME } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { isUiSize, UI_SIZES } from '../../session/ui-scale.ts';
import { setLook } from '../../session/look.ts';
import { Icon, IconButton } from '../icons/Icon.tsx';
import { useState } from 'preact/hooks';
import { LessonsDialog } from '../lessons/LessonsDialog.tsx';
import { openPriorities } from '../../session/priorities-dialog.ts';
import { canRedo, canUndo } from '../../session/history.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';
import { openDisplaySettings } from '../display-settings/state.ts';
import { openStoreySettings } from '../storeys/storey-actions.ts';
import { SamplesDialog } from '../samples/SamplesDialog.tsx';
import { FurnitureMenu } from '../furniture/FurnitureMenu.tsx';
import { downloadProject, resetUi } from '../safe/rescue.ts';
import { useSession } from '../use-session.ts';
import { StyleSwitch } from '../ViewControls.tsx';
import { ProjectMenu } from '../project/ProjectMenu.tsx';
import { isDirty, projectState, projectTitle } from '../../session/project.ts';

/** Propiska názvu projektu: soubor a poslední verze v prohlížeči. */
function projectHint(s: Session) {
  const st = projectState(s);
  const file = st.fileName ? `Soubor ${st.fileName}` : 'Zatím neuloženo do souboru';
  const at = st.storedAt?.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
  return at ? `${file} · v prohlížeči uloženo ${at}` : file;
}

/** Motiv rozhraní a podklad výkresu (koncepce rozhraní, část 5). */
function LookToggles({ s }: { s: Session }) {
  const dark = s.theme === 'dark';
  return (
    <div class="tool-group">
      <IconButton
        icon="paper"
        label={s.paper === 'dark' ? 'Podklad výkresu: tmavý' : 'Podklad výkresu: papír'}
        description="Přepne podklad výkresu (papír / tmavý). Tisk a export mají vždy původní barvy."
        testid="paper-toggle"
        pressed={s.paper === 'dark'}
        onClick={() => setLook(s, { paper: s.paper === 'dark' ? 'light' : 'dark' })}
      />
      <IconButton
        icon={dark ? 'sun' : 'moon'}
        label={dark ? 'Světlý motiv' : 'Tmavý motiv'}
        description="Přepne motiv rozhraní; podklad výkresu jde s ním (lze změnit vedle)."
        testid="theme-toggle"
        onClick={() => setLook(s, { theme: dark ? 'light' : 'dark', paper: dark ? 'light' : 'dark' })}
      />
      <select
        class="ui-size"
        data-testid="ui-size"
        aria-label="Velikost rozhraní"
        title="Velikost rozhraní (písmo, ikony, panely; výkres se nemění)"
        value={s.uiSize}
        onChange={(e) => {
          const v = e.currentTarget.value;
          if (isUiSize(v)) setLook(s, { size: v });
        }}
      >
        {UI_SIZES.map((o) => (
          <option key={o.id} value={o.id}>
            {`Aa ${o.label}`}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Nastavení (koncepce rozhraní: okna nastavení): Priority spojování, Nastavení podlaží, Nastavení kót,
 *  Obnovit rozhraní, záchranné stažení, Galerie napojení a Galerie ikon (vývoj; dřív odkaz v liště, připomínka uživatele 2026-11-30). */
function SettingsMenu({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  return (
    <div class="settings-menu">
      <button data-testid="settings-open" title="Nastavení projektu" onClick={() => setOpen(!open)}>
        Nastavení ▾
      </button>
      {open && (
        <div class="settings-list panel" role="menu">
          <button
            role="menuitem"
            data-testid="settings-priorities"
            onClick={() => (setOpen(false), openPriorities(s))}
          >
            Priority spojování…
          </button>
          <button
            role="menuitem"
            data-testid="settings-storeys"
            title="Podlaží budovy: vložit nad / pod, duplikovat, smazat, názvy, úrovně a výšky"
            onClick={() => (setOpen(false), openStoreySettings(s))}
          >
            Nastavení podlaží…
          </button>
          <button
            role="menuitem"
            data-testid="settings-dimensions"
            title="Vzhled kót ve stylu aktivního pohledu"
            onClick={() => (setOpen(false), openDimensionSettings(s))}
          >
            Nastavení kót…
          </button>
          <button
            role="menuitem"
            data-testid="settings-display"
            title="Významy čar a položky kresby: co se kreslí a jakou čarou, styly vedle sebe"
            onClick={() => (setOpen(false), openDisplaySettings(s))}
          >
            Nastavení zobrazení…
          </button>
          <button
            role="menuitem"
            data-testid="settings-reset-ui"
            title="Smaže uložené nastavení rozhraní (panely, motiv, velikost, okna); projekty a model zůstanou"
            onClick={() => {
              setOpen(false);
              if (window.confirm('Obnovit výchozí rozhraní? Projekty a rozpracovaný model zůstanou.'))
                resetUi(s);
            }}
          >
            Obnovit rozhraní
          </button>
          <button
            role="menuitem"
            data-testid="settings-download"
            title="Stáhne aktuální projekt jako soubor .bim (záchrana dat)"
            onClick={() => (setOpen(false), downloadProject(s))}
          >
            Stáhnout projekt (záchrana)
          </button>
          <a
            role="menuitem"
            class="settings-link"
            data-testid="settings-gallery"
            href="#galerie"
            title="Galerie napojení stěn (pro vývoj)"
            onClick={() => setOpen(false)}
          >
            Galerie napojení (vývoj)
          </a>
          <a
            role="menuitem"
            class="settings-link"
            data-testid="settings-icons"
            href="#ikony"
            title="Všechny ikony programu ve třech velikostech a návrhy k výběru (pro vývoj)"
            onClick={() => setOpen(false)}
          >
            Galerie ikon (vývoj)
          </a>
        </div>
      )}
    </div>
  );
}

/** Ukázkový projekt a testovací scény (pokyn uživatele 2026-11-26). */
function SamplesButton({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        data-testid="samples-open"
        title="Ukázkový projekt a testovací scény"
        onClick={() => setOpen(true)}
      >
        Ukázky
      </button>
      {open && <SamplesDialog s={s} onClose={() => setOpen(false)} />}
    </>
  );
}

export function AppBar({ s }: { s: Session }) {
  useSession(s);
  const [lessons, setLessons] = useState(false);
  return (
    <header class="appbar" data-testid="appbar">
      <span class="brand" title={CORE_NAME}>
        BIM-light
      </span>
      <ProjectMenu s={s} />
      <span class="project" data-testid="project-title" title={projectHint(s)}>
        {projectTitle(s)}
        {isDirty(s) && <span title="Neuložené změny">&nbsp;*</span>}
      </span>
      {/* Název jádra jen v bublině značky (připomínka uživatele 2026-11-30: méně textu v liště). */}
      <span data-testid="core-name" hidden>
        {CORE_NAME}
      </span>
      <StyleSwitch s={s} />
      <button
        class="style-settings"
        data-testid="style-settings"
        title="Nastavení stylu – podrobnost, čáry, kóty, vrstvy, přepisy"
        onClick={() => openDisplaySettings(s)}
      >
        <Icon name="settings" size={16} />
        <span class="style-settings-label">Nastavení stylu</span>
      </button>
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
      <SettingsMenu s={s} />
      <FurnitureMenu s={s} />
      <SamplesButton s={s} />
      <IconButton icon="help" label="Průvodní lekce" testid="lessons-open" onClick={() => setLessons(true)} />
      {lessons && <LessonsDialog s={s} onClose={() => setLessons(false)} />}
      <LookToggles s={s} />
    </header>
  );
}
