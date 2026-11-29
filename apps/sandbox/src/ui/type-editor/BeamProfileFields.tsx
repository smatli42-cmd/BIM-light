// Editor typů → Trámy: tvar průřezu (K3 – knihovna profilů): obdélník, jekl, I, U, L a jejich tloušťky;
// náhled průřezu z částí profilu (jádro beam/profile.ts). Změna = příkaz beamType.update (Undo).
import {
  BEAM_PROFILE_KINDS,
  BEAM_PROFILE_NAMES,
  profileArea,
  profileParts,
  type BeamProfile,
  type BeamProfileKind,
  type BeamType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

/** Výchozí tloušťky při změně tvaru (podle velikosti průřezu, zaokrouhleno). */
function defaults(kind: BeamProfileKind, b: number, h: number): BeamProfile {
  const t = Math.max(3, Math.round(Math.min(b, h) / 20));
  if (kind === 'rhs' || kind === 'l') return { kind, t };
  if (kind === 'ipe' || kind === 'u') return { kind, tw: Math.max(4, Math.round(h / 30)), tf: t + 2 };
  return { kind: 'rect' };
}

const FIELDS: Record<BeamProfileKind, [string, string][]> = {
  rect: [],
  rhs: [['t', 'Tloušťka stěny (mm)']],
  ipe: [
    ['tw', 'Tloušťka stojiny (mm)'],
    ['tf', 'Tloušťka pásnice (mm)'],
  ],
  u: [
    ['tw', 'Tloušťka stojiny (mm)'],
    ['tf', 'Tloušťka pásnic (mm)'],
  ],
  l: [['t', 'Tloušťka ramen (mm)']],
};

export function BeamProfileFields({ s, type }: { s: Session; type: BeamType }) {
  const p = type.profile;
  const set = (profile: BeamProfile) => s.run('beamType.update', { typeId: type.id, profile });
  return (
    <>
      <label>
        Tvar průřezu
        <select
          data-testid="beam-type-profile"
          value={p.kind}
          onChange={(e) => set(defaults(e.currentTarget.value as BeamProfileKind, type.width, type.height))}
        >
          {BEAM_PROFILE_KINDS.map((k) => (
            <option key={k} value={k}>
              {BEAM_PROFILE_NAMES[k]}
            </option>
          ))}
        </select>
      </label>
      {FIELDS[p.kind].map(([key, label]) => (
        <label key={key}>
          {label}
          <NumberInput
            testid={`beam-type-profile-${key}`}
            value={(p as unknown as Record<string, number>)[key] ?? 0}
            onSet={(v) => set({ ...p, [key]: v } as BeamProfile)}
          />
        </label>
      ))}
      <p class="muted">Plocha průřezu {Math.round(profileArea(p, type.width, type.height))} mm².</p>
    </>
  );
}

/** Části profilu jako obdélníky náhledu (souřadnice náhledu: y dolů, x zleva = levý bok). */
export function profileRects(type: BeamType, k: number, x: number, y: number) {
  const [b, h] = [type.width, type.height];
  return profileParts(type.profile, b, h).map(([x0, y0, x1, y1]) => ({
    x: x + (b - x1) * k,
    y: y + (h - y1) * k,
    w: (x1 - x0) * k,
    h: (y1 - y0) * k,
  }));
}
