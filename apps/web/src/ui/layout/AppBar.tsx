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
import { FurnitureMenu } from '../furniture/FurnitureMenu.tsx';
import { downloadProject, resetUi } from '../safe/rescue.ts';
import { useSession } from '../use-session.ts';
import { StyleSwitch } from '../ViewControls.tsx';
import { ProjectMenu } from '../project/ProjectMenu.tsx';
import { isDirty, projectState, projectTitle } from '../../session/project.ts';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';

/** Propiska názvu projektu: soubor a poslední verze v prohlížeči. */
export function projectHint(s: Session) {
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
  const close = () => setOpen(false);
  const item = (testid: string, label: string, run: () => void, title?: string) => (
    <MenuItem testid={testid} label={label} title={title} onClick={() => (close(), run())} />
  );
  return (
    <div class="settings-menu">
      <button data-testid="settings-open" title="Nastavení projektu" onClick={() => setOpen(!open)}>
        Nastavení ▾
      </button>
      {open && (
        <div class="settings-list menu" role="menu">
          {item('settings-priorities', 'Priority spojování…', () => openPriorities(s))}
          {item(
            'settings-storeys',
            'Nastavení podlaží…',
            () => openStoreySettings(s),
            'Podlaží budovy: vložit nad / pod, duplikovat, smazat, názvy, úrovně a výšky',
          )}
          {item(
            'settings-dimensions',
            'Nastavení kót…',
            () => openDimensionSettings(s),
            'Vzhled kót ve stylu aktivního pohledu',
          )}
          {item(
            'settings-display',
            'Nastavení zobrazení…',
            () => openDisplaySettings(s),
            'Významy čar a položky kresby: co se kreslí a jakou čarou, styly vedle sebe',
          )}
          <MenuSep />
          {item(
            'settings-reset-ui',
            'Obnovit rozhraní',
            () => {
              if (window.confirm('Obnovit výchozí rozhraní? Projekty a rozpracovaný model zůstanou.'))
                resetUi(s);
            },
            'Smaže uložené nastavení rozhraní (panely, motiv, velikost, okna); projekty a model zůstanou',
          )}
          {item(
            'settings-download',
            'Stáhnout projekt (záchrana)',
            () => downloadProject(s),
            'Stáhne aktuální projekt jako soubor .bim (záchrana dat)',
          )}
          <MenuSep />
          <MenuHead>Pro vývoj</MenuHead>
          <DevLink
            testid="settings-gallery"
            href="#galerie"
            label="Galerie napojení (vývoj)"
            title="Galerie napojení stěn (pro vývoj)"
            close={close}
          />
          <DevLink
            testid="settings-icons"
            href="#ikony"
            label="Galerie ikon (vývoj)"
            title="Všechny ikony programu ve třech velikostech a návrhy k výběru (pro vývoj)"
            close={close}
          />
        </div>
      )}
    </div>
  );
}

/** Odkaz v nabídce (přechod jinam) vypadá jako ostatní řádky nabídky. */
export function DevLink(p: {
  testid: string;
  href: string;
  label: string;
  title: string;
  close: () => void;
}) {
  return (
    <a
      role="menuitem"
      class="menu-item"
      data-testid={p.testid}
      href={p.href}
      title={p.title}
      onClick={p.close}
    >
      <span class="menu-ic" />
      <span class="menu-text">{p.label}</span>
      <span class="menu-key" />
      <span class="menu-sub">›</span>
    </a>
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
      <IconButton icon="help" label="Průvodní lekce" testid="lessons-open" onClick={() => setLessons(true)} />
      {lessons && <LessonsDialog s={s} onClose={() => setLessons(false)} />}
      <LookToggles s={s} />
    </header>
  );
}
