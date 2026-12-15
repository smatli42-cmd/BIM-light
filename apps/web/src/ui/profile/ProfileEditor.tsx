// Okno Profily (atyp A3a, navrh-atyp-nabytek-2 3.2, Rozhodl Code 4): vlevo knihovna profilů projektu (Nový –
// nabídka na levý klik: prázdný k nakreslení nebo šablona; Kopie, Smazat), uprostřed společná kreslicí plocha
// (ShapeSurfaceView – obrys, otvory, řídicí kóty, bod vložení), vpravo vlastnosti (název, rozměry
// parametrického, převod na kreslený). Ctrl+Z / Ctrl+Y v okně; Esc, které plocha nepotřebuje, okno zavře.
import { PROFILE_TEMPLATES, type ProfileDef } from '@bim-light/core';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { ShapeSurfaceView } from '../shape-editor/ShapeSurfaceView.tsx';
import { useSession } from '../use-session.ts';
import { profileDoc } from './profile-doc.ts';
import {
  closeProfileEditor,
  createProfile,
  profileEditor,
  selectProfile,
  type ProfileEditorState,
} from './profile-editor-state.ts';
import { ProfileProps } from './ProfileProps.tsx';

type Props = { s: Session; st: ProfileEditorState };

function NewMenu({ s, close }: { s: Session; close: () => void }) {
  const add = (params: Record<string, unknown>) => (close(), createProfile(s, 'profile.create', params));
  return (
    <div
      class="menu profile-new-menu"
      data-testid="profile-new-menu"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button data-testid="profile-new-empty" onClick={() => add({ name: 'Nový profil' })}>
        Prázdný – nakreslit obrys
      </button>
      <div class="menu-title muted">Ze šablony</div>
      {PROFILE_TEMPLATES.map((t) => (
        <button key={t.key} data-testid={`profile-new-${t.key}`} onClick={() => add({ template: t.key })}>
          {t.name}
        </button>
      ))}
    </div>
  );
}

function Library({ s, st }: Props) {
  const [menu, setMenu] = useState(false);
  const list = Object.values(s.model.profiles);
  const id = st.profileId;
  return (
    <div class="profile-library" data-testid="profile-library">
      <div class="item-symbol-bar">
        <button data-testid="profile-new" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          Nový ▾
        </button>
        <button
          data-testid="profile-duplicate"
          disabled={!id}
          onClick={() => createProfile(s, 'profile.duplicate', { profileId: id })}
        >
          Kopie
        </button>
        <button
          data-testid="profile-delete"
          disabled={!id}
          onClick={() => s.run('profile.delete', { profileId: id })}
        >
          Smazat
        </button>
      </div>
      {menu && <NewMenu s={s} close={() => setMenu(false)} />}
      <ul class="profile-list">
        {list.map((p) => (
          <li key={p.id}>
            <button
              class={p.id === id ? 'on' : ''}
              data-testid={`profile-item-${p.name}`}
              onClick={() => selectProfile(s, p.id)}
            >
              {p.name}
            </button>
          </li>
        ))}
        {!list.length && <li class="muted">Knihovna je prázdná – Nový ▾</li>}
      </ul>
    </div>
  );
}

function onKey(s: Session, e: KeyboardEvent) {
  e.stopPropagation();
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) {
    e.preventDefault();
    if (k === 'y') s.redo();
    else s.undo();
  }
  if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) closeProfileEditor(s);
}

function Body({ s, p }: { s: Session; p: ProfileDef }) {
  return (
    <>
      <ShapeSurfaceView
        key={p.id}
        s={s}
        doc={() => profileDoc(s, s.model.profiles[p.id] ?? p)}
        testid="profile"
      />
      <ProfileProps s={s} p={p} />
    </>
  );
}

export function ProfileEditor({ s }: { s: Session }) {
  useSession(s);
  const st = profileEditor(s);
  return st ? <Dialog s={s} st={st} /> : null;
}

function Dialog({ s, st }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => ref.current?.focus(), []);
  const p = st.profileId ? s.model.profiles[st.profileId] : undefined;
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && closeProfileEditor(s)}>
      <div
        class="dialog profile-editor panel"
        role="dialog"
        aria-label="Profily"
        data-testid="profile-editor"
        tabIndex={-1}
        ref={ref}
        onKeyDown={(e) => onKey(s, e)}
      >
        <div class="find-head">
          <strong>Profily</strong>
          <span class="muted">Průřezy pro šatní tyče, lišty a vlysy – knihovna projektu.</span>
          <IconButton
            icon="close"
            label="Zavřít"
            testid="profile-close"
            onClick={() => closeProfileEditor(s)}
          />
        </div>
        <div class="profile-editor-body">
          <Library s={s} st={st} />
          {p ? <Body s={s} p={p} /> : <div class="muted">Vyber nebo vytvoř profil.</div>}
        </div>
      </div>
    </div>
  );
}
