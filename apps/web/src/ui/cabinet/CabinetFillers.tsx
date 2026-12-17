// Dolištování ve vlastnostech korpusu (připomínka uživatele 2026-12-11 / 6): šířky lišt vlevo, vpravo
// a nahoře (0 = bez) a tlačítko Dotáhnout (cabinet.fitFillers – mezera ke stěně, skříni a stropu).
import type { Cabinet, CabinetFillers as Fillers } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num } from '../stair/StairFields.tsx';
import { Button } from '../kit/Button.tsx';

/** Dotáhnout dolištování podle okolí; hláška řekne, co se našlo. */
export function fitFillers(s: Session, c: Cabinet) {
  const r = s.run('cabinet.fitFillers', { cabinetId: c.id });
  const f = r.ok ? s.model.cabinets[c.id]?.corpus?.fillers : undefined;
  const parts = [
    f?.left && `vlevo ${f.left}`,
    f?.right && `vpravo ${f.right}`,
    f?.top && `nahoře ${f.top}`,
  ].filter(Boolean);
  s.toast(
    parts.length
      ? `Dolištování: ${parts.join(', ')} mm`
      : 'Dolištování: v okolí do 300 mm není stěna, skříň ani strop',
  );
}

const SIDES: readonly [keyof Fillers, string][] = [
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
  ['top', 'Nahoře'],
];

export function CabinetFillers({ s, c }: { s: Session; c: Cabinet }) {
  const f = c.corpus?.fillers ?? {};
  return (
    <fieldset class="plain" data-testid="cabinet-fillers">
      <legend>Dolištování (mm)</legend>
      {SIDES.map(([k, label]) => (
        <Num
          key={k}
          label={label}
          testid={`cabinet-filler-${k}`}
          value={f[k] ?? 0}
          on={(v) => s.run('cabinet.setCorpus', { cabinetId: c.id, fillers: { [k]: Math.max(0, v) } })}
        />
      ))}
      <Button
        testid="cabinet-fillers-fit"
        title="Lišty dotáhne ke stěně, sousední skříni a stropu (mezera do 300 mm)"
        onClick={() => fitFillers(s, c)}
      >
        Dotáhnout ke stěně a stropu
      </Button>
    </fieldset>
  );
}
