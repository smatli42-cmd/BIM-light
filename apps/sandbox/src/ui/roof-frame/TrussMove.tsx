// Plná vazba vybraného trámu krovu (S4c – stávající krov podle zaměření): poloha vazby od začátku hřebene
// a svislý posun celé vazby (roofFrame.moveTruss – posunuté trámy se zamknou), jako u Archicadu „posunout
// vazbu“ na zaměřenou polohu. Zobrazí se jen u trámu, který patří plné vazbě generátoru.
import { frameTrusses, trussKeyOf, type Beam } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

export function TrussMove({ s, b }: { s: Session; b: Beam }) {
  const frame = b.generator && s.model.roofFrames[b.generator.generatorId];
  const key = trussKeyOf(b);
  const t = frame && key ? frameTrusses(s.model, frame).find((x) => x.truss === key) : undefined;
  if (!frame || !t) return null;
  const run = (p: Record<string, number>) =>
    s.run('roofFrame.moveTruss', { roofId: frame.roofId, truss: t.truss, ...p });
  return (
    <fieldset class="ib-point" data-testid="truss-move">
      <legend>Plná vazba ({t.beamIds.length} trámů)</legend>
      <label title="Vzdálenost osy sloupků od začátku hřebene; změna posune celou vazbu a zamkne ji">
        Poloha od začátku hřebene (mm)
        <NumberInput testid="truss-along" value={t.along} onSet={(to) => run({ to })} />
      </label>
      <label title="Posune celou vazbu nahoru (+) nebo dolů (−) a zamkne ji">
        Posunout svisle o (mm)
        <NumberInput testid="truss-dz" value={0} onSet={(dz) => dz && run({ dz })} />
      </label>
    </fieldset>
  );
}
