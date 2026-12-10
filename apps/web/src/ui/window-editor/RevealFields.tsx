// Ostění v editoru okna (připomínka uživatele 2026-12-10): druh a rozměry ozubu vně / uvnitř – změna se
// hned ukáže v náhledu půdorysné značky. Jen příkaz windowType.update (výchozí ozub doplní jádro).
import type { Reveal, WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { REVEAL_KINDS, REVEAL_LABELS } from '../infobox/window-type-labels.ts';

type Side = 'exterior' | 'interior';

function SideFields({ s, t, side }: { s: Session; t: WindowType; side: Side }) {
  const r = t.reveals[side];
  const set = (patch: Partial<Reveal>) =>
    s.run('windowType.update', { typeId: t.id, reveals: { [side]: patch } });
  const name = side === 'exterior' ? 'Ostění vně' : 'Ostění uvnitř';
  const num = (k: 'width' | 'depth') => (
    <label>
      {`${name} – ${(REVEAL_LABELS[k] ?? k).toLowerCase()}`}
      <input
        type="number"
        min={0}
        data-testid={`we-reveal-${side}-${k}`}
        value={r[k]}
        onChange={(e) => set({ [k]: Number(e.currentTarget.value) })}
      />
    </label>
  );
  return (
    <>
      <label>
        {name}
        <select
          data-testid={`we-reveal-${side}`}
          value={r.kind}
          onChange={(e) => set({ kind: e.currentTarget.value as Reveal['kind'] })}
        >
          {REVEAL_KINDS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {r.kind !== 'straight' && num('width')}
      {r.kind === 'rebate' && num('depth')}
    </>
  );
}

export function RevealFields({ s, t }: { s: Session; t: WindowType }) {
  return (
    <>
      <SideFields s={s} t={t} side="exterior" />
      <SideFields s={s} t={t} side="interior" />
    </>
  );
}
