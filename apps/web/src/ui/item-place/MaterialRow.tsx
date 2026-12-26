// Řádek materiálu (maketa „Potah: látka petrolejová – Změnit“): vzorek barvy, role a název; Změnit otevře výběr materiálu.
import type { Id, Model } from '@bim-light/core';
import { startMaterialPick } from '../../session/material-pick.ts';
import type { Session } from '../../session/session.ts';

/** Materiál, který role dostane, když ji nikdo nevybral – jen pro text. */
const DEFAULT_TEXT = 'základní podle šablony';

export const materialText = (m: Model, id: Id | null | undefined) =>
  (id && m.materials[id]?.name) || DEFAULT_TEXT;

export function MaterialRow(p: {
  s: Session;
  testid: string;
  label: string;
  value: Id | null | undefined;
  on: (id: Id) => void;
}) {
  const { s, value } = p;
  const color = value ? s.model.materials[value]?.color : undefined;
  return (
    <button
      type="button"
      class="cp-b cm-mat"
      data-testid={p.testid}
      onClick={() => startMaterialPick(s, value ?? null, p.label.toLowerCase(), p.on)}
    >
      <i style={color ? { background: color } : undefined} />
      <span>
        {p.label}
        <small>{materialText(s.model, value)}</small>
      </span>
      <em>Změnit</em>
    </button>
  );
}
