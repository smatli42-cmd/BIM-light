// Společná pole info boxu trámu (S4a): role, typ (průřez), zarovnání osy v průřezu, výběr ze seznamu.
import {
  BEAM_H_ALIGNS,
  BEAM_ROLE_NAMES,
  BEAM_ROLES,
  BEAM_V_ALIGNS,
  DEFAULT_BEAM_TYPE,
  type BeamHAlign,
  type BeamRole,
  type BeamVAlign,
  type Model,
} from '@bim-light/core';

export const V_ALIGN_LABEL: Record<BeamVAlign, string> = {
  top: 'osa na horním líci',
  center: 'osa ve středu',
  bottom: 'osa na spodním líci',
};
export const H_ALIGN_LABEL: Record<BeamHAlign, string> = {
  left: 'osa na levém boku',
  center: 'osa ve středu',
  right: 'osa na pravém boku',
};

export const ROLE_OPTIONS: [string, string][] = BEAM_ROLES.map((r) => [r, BEAM_ROLE_NAMES[r]]);
export const V_OPTIONS: [string, string][] = BEAM_V_ALIGNS.map((v) => [v, V_ALIGN_LABEL[v]]);
export const H_OPTIONS: [string, string][] = BEAM_H_ALIGNS.map((v) => [v, H_ALIGN_LABEL[v]]);

/** Typy trámů projektu jako volby; `byRole` = první volba „podle prvku“ (výchozí průřez prvku). */
export function typeOptions(m: Model, byRole?: BeamRole): [string, string][] {
  const types: [string, string][] = Object.values(m.beamTypes).map((t) => [t.id, `${t.mark} · ${t.name}`]);
  if (!byRole) return types;
  const def = m.beamTypes[DEFAULT_BEAM_TYPE[byRole]];
  return [['', `podle prvku · ${def?.name ?? '—'}`], ...types];
}

export function Select(p: {
  label: string;
  testid: string;
  value: string;
  options: [string, string][];
  on: (v: string) => void;
}) {
  return (
    <label>
      {p.label}
      <select data-testid={p.testid} value={p.value} onChange={(e) => p.on(e.currentTarget.value)}>
        {p.options.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Row({ label, value, testid }: { label: string; value: string; testid?: string }) {
  return (
    <div class="ib-row">
      <span class="muted">{label}</span>
      <strong data-testid={testid}>{value}</strong>
    </div>
  );
}

export const mm = (v: number) => String(Math.round(v));
