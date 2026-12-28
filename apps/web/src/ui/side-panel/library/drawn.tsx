// Dlaždice Symboly 2D: profily a symboly projektu nakreslené v Editoru 2D (dnešní Knihovna 2D) v jednom seznamu.
// Symbol klik dá na kurzor a tažení vloží puštěním (jako okno Značky 2D), dvojklik a tužka otevřou Editor 2D;
// profil se rozbalí na míry a akce.
import { BLOCK_PURPOSE_NAMES, PROFILE_TEMPLATES, type Block2D, type ProfileDef } from '@bim-light/core';
import { newSymbol, openEditor2D } from '../../../session/editor2d.ts';
import { chooseSymbol, openLibrary } from '../../../session/library-state.ts';
import { editProfile, newProfile } from '../../../session/profile.ts';
import type { Session } from '../../../session/session.ts';
import { setSidePanel } from '../../../session/side-panel.ts';
import { WORK_PURPOSES } from '../../editor2d/Library2D.tsx';
import { ProfileActions, profileNote } from '../../editor2d/ProfileLibrary.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { Button } from '../../kit/Button.tsx';
import { Dropdown } from '../../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../../kit/Menu.tsx';
import { startSymbolPick } from '../../library/SymbolGrid.tsx';
import { SymbolPreview } from '../../library/SymbolPreview.tsx';
import { found } from '../../type-editor/shell/keys.ts';
import type { LibKind, LibRow } from './types.ts';

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'cs');

const profileRow = (s: Session, p: ProfileDef): LibRow => ({
  id: p.id,
  testid: `profile-item-${p.id}`,
  name: p.name,
  note: 'profil',
  title: profileNote(s, p),
  swatch: () => <Icon name="cad-profile" size={18} />,
  detail: () => (
    <>
      <p class="sd-hint">{profileNote(s, p)}</p>
      <ProfileActions s={s} p={p} />
    </>
  ),
  onDblClick: () => editProfile(s, p.id),
});

function symbolRow(s: Session, b: Block2D): LibRow {
  const edit = () => {
    // Dvojklik začal dvěma kliky, které daly symbol na kurzor; po zavření editoru by ho další klik vložil.
    if (s.tool.id === 'symbol') s.setTool('select');
    setSidePanel(s, { taken: false });
    void openEditor2D(s, b.id);
  };
  const symbol = b.purpose === 'symbol';
  return {
    id: b.id,
    testid: `library2d-item-${b.id}`,
    name: b.name,
    note: symbol ? 'symbol' : BLOCK_PURPOSE_NAMES[b.purpose].toLowerCase(),
    title: symbol ? `${b.name}: klikni a pak do výkresu, dvojklik upraví` : `${b.name}: dvojklik upraví`,
    swatch: () => <SymbolPreview model={s.model} blockId={b.id} />,
    ...(symbol && {
      onClick: () => chooseSymbol(s, b.id),
      onTake: (e: PointerEvent) => {
        if (e.button !== 0) return;
        startSymbolPick(s, b.id, e);
        setSidePanel(s, { taken: true });
      },
    }),
    onDblClick: edit,
    edit: { testid: `library2d-edit-${b.id}`, label: `Upravit ${b.name}`, run: edit },
  };
}

function CreateMenu({ s, close }: { s: Session; close: () => void }) {
  const profile = (template?: string) => () => {
    close();
    newProfile(s, template);
  };
  return (
    <>
      <MenuItem testid="library2d-new" icon="symbol" label="Symbol" onClick={() => (close(), newSymbol(s))} />
      <MenuItem testid="profile-new" icon="cad-profile" label="Profil" onClick={profile()} />
      <MenuSep />
      <MenuHead>Profil ze šablony</MenuHead>
      {PROFILE_TEMPLATES.map((t) => (
        <MenuItem key={t.key} testid={`profile-new-${t.key}`} label={t.name} onClick={profile(t.key)} />
      ))}
    </>
  );
}

export const DRAWN_KIND: LibKind = {
  id: 'library2d',
  name: 'Symboly 2D',
  icon: 'cad-profile',
  testid: 'tab-library2d',
  rows: ({ s }, query) => [
    ...Object.values(s.model.profiles)
      .filter((p) => found(`${p.name} profil`, query))
      .sort(byName)
      .map((p) => profileRow(s, p)),
    ...Object.values(s.model.blocks ?? {})
      .filter((b) => !WORK_PURPOSES.has(b.purpose))
      .filter((b) => found(`${b.name} ${BLOCK_PURPOSE_NAMES[b.purpose]} symbol`, query))
      .sort(byName)
      .map((b) => symbolRow(s, b)),
  ],
  foot: ({ s }) => (
    <>
      <Dropdown class="btn" testid="library-draw-new" button="Nakreslit nový ▾" fit>
        {(close) => <CreateMenu s={s} close={close} />}
      </Dropdown>
      <Button testid="library-symbols-window" onClick={() => openLibrary(s, 'symbols')}>
        Značky 2D…
      </Button>
    </>
  ),
};
