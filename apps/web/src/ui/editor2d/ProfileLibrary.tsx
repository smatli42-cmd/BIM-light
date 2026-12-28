// Knihovna 2D › Profily (ED5, akceptační list 6; Rozhodl Code návrhu -2 bod 11): profily projektu s ikonou
// Profil, Nový ze šablony nebo prázdný, dvojklik / Upravit otevře okno Editoru 2D, parametrický se mění čísly,
// Kopie a Smazat. Každá změna = jeden příkaz profile.* (Zpět).
import {
  PROFILE_DIM_NAMES,
  PROFILE_FORM_DIMS,
  PROFILE_TEMPLATES,
  profileShapeLabel,
  profileSize,
  profileUsers,
  type ProfileDef,
} from '@bim-light/core';
import { editProfile, newProfile } from '../../session/profile.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { NumberInput } from '../NumberInput.tsx';

const EMPTY = '__prazdny';

function ParamDims({ s, p }: { s: Session; p: ProfileDef }) {
  if (p.shape.kind !== 'param') return null;
  const dims = p.shape.dims;
  return (
    <div class="profile-dims">
      {PROFILE_FORM_DIMS[p.shape.form].map((k) => (
        <label key={k} class="field">
          <span>{`${PROFILE_DIM_NAMES[k] ?? k} (mm)`}</span>
          <NumberInput
            testid={`profile-dim-${k}`}
            value={dims[k] ?? 0}
            onSet={(v) => s.run('profile.update', { profileId: p.id, dims: { [k]: v } })}
          />
        </label>
      ))}
    </div>
  );
}

/** Míry a akce profilu (řádek panelu a Knihovna pravého panelu R6). */
export function ProfileActions({ s, p }: { s: Session; p: ProfileDef }) {
  return (
    <>
      <ParamDims s={s} p={p} />
      <div class="profile-actions">
        <button data-testid={`profile-edit-${p.id}`} onClick={() => editProfile(s, p.id)}>
          {p.shape.kind === 'drawn' ? 'Upravit' : 'Kreslit v Editoru 2D'}
        </button>
        <button onClick={() => s.run('profile.duplicate', { profileId: p.id })}>Kopie</button>
        <button
          data-testid={`profile-delete-${p.id}`}
          onClick={() => s.run('profile.delete', { profileId: p.id })}
        >
          Smazat
        </button>
      </div>
    </>
  );
}

/** „obdélník · 60 × 40 mm · tyče: 2“. */
export function profileNote(s: Session, p: ProfileDef): string {
  const z = profileSize(p);
  const used = profileUsers(s.model, p.id).length;
  const empty = p.shape.kind === 'drawn' && p.shape.contour.points.length < 2;
  const shape = empty ? 'zatím bez tvaru' : `${profileShapeLabel(p)} · ${z.width} × ${z.height} mm`;
  return `${shape}${used ? ` · tyče: ${used}` : ''}`;
}

function Row({ s, p }: { s: Session; p: ProfileDef }) {
  // Dvojklik do pole označuje číslo, řádek neotevírá.
  const openIt = (e: MouseEvent) => !(e.target as Element).closest('input') && editProfile(s, p.id);
  return (
    <li data-testid={`profile-item-${p.id}`} class="profile-row" onDblClick={openIt}>
      <div class="profile-head">
        <Icon name="cad-profile" size={18} />
        <strong>{p.name}</strong>
        <span class="muted">{profileNote(s, p)}</span>
      </div>
      <ProfileActions s={s} p={p} />
    </li>
  );
}

export function ProfileLibrary({ s }: { s: Session }) {
  const list = Object.values(s.model.profiles).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  return (
    <div class="profiles2d" data-testid="profiles2d">
      <select
        data-testid="profile-new"
        value=""
        onChange={(e) => {
          const v = e.currentTarget.value;
          if (v) newProfile(s, v === EMPTY ? undefined : v);
        }}
      >
        <option value="">Nový profil…</option>
        <option value={EMPTY}>Prázdný – nakreslit v Editoru 2D</option>
        {PROFILE_TEMPLATES.map((t) => (
          <option key={t.key} value={t.key}>
            {`Ze šablony: ${t.name}`}
          </option>
        ))}
      </select>
      {!list.length && (
        <p class="muted">Zatím žádný profil. Průřez lišty, vlysu nebo tyče založ ze šablony.</p>
      )}
      <ul class="plain-list">
        {list.map((p) => (
          <Row key={p.id} s={s} p={p} />
        ))}
      </ul>
    </div>
  );
}
