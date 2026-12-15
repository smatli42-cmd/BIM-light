// Vlastnosti vybraného profilu v okně Profily (atyp A3a): název, druh a rozměr, plocha, rozměry
// parametrického tvaru, převod na kreslený, bod vložení na střed. Každá změna = příkaz profile.* (Zpět).
import {
  PROFILE_DIM_NAMES,
  PROFILE_FORM_DIMS,
  PROFILE_FORM_NAMES,
  profileFaceArea,
  profileShapeLabel,
  profileSize,
  type ProfileDef,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

function ParamDims({ s, p }: { s: Session; p: ProfileDef }) {
  if (p.shape.kind !== 'param') return null;
  const { form, dims } = p.shape;
  return (
    <>
      <div class="muted">{PROFILE_FORM_NAMES[form]}</div>
      {PROFILE_FORM_DIMS[form].map((k) => (
        <label key={k} class="field">
          <span>{`${PROFILE_DIM_NAMES[k] ?? k} (mm)`}</span>
          <NumberInput
            testid={`profile-dim-${k}`}
            value={dims[k] ?? 0}
            onSet={(v) => s.run('profile.update', { profileId: p.id, dims: { [k]: v } })}
          />
        </label>
      ))}
      <button data-testid="profile-to-drawn" onClick={() => s.run('profile.toDrawn', { profileId: p.id })}>
        Převést na kreslený (upravit tvar)
      </button>
    </>
  );
}

export function ProfileProps({ s, p }: { s: Session; p: ProfileDef }) {
  const z = profileSize(p);
  const rename = (v: string) =>
    v.trim() && v.trim() !== p.name && s.run('profile.update', { profileId: p.id, name: v });
  return (
    <div class="profile-props" data-testid="profile-props">
      <label class="field">
        <span>Název</span>
        <input
          key={p.id + p.name}
          data-testid="profile-name"
          defaultValue={p.name}
          onKeyDown={(e) => e.key === 'Enter' && rename(e.currentTarget.value)}
          onBlur={(e) => rename(e.currentTarget.value)}
        />
      </label>
      <div data-testid="profile-size">{`${profileShapeLabel(p)} · ${z.width} × ${z.height} mm`}</div>
      <div class="muted">{`Plocha ${Math.round(profileFaceArea(p))} mm²`}</div>
      <ParamDims s={s} p={p} />
      {p.shape.kind === 'drawn' && (
        <div class="muted">
          Obrys kresli řetězovou čarou (klik do prvního bodu uzavře), tvar uvnitř = otvor. Číslo kóty přepíše
          rozměr – posune se polovina tvaru za středem kóty.
        </div>
      )}
      <button
        data-testid="profile-origin-reset"
        disabled={!p.origin}
        onClick={() => s.run('profile.update', { profileId: p.id, origin: null })}
      >
        Bod vložení na střed
      </button>
    </div>
  );
}
