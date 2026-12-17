// Info box ploché střechy – P4 (plocha-strecha P4, akceptační list 2, 5, 7): souhrn vyrovnávací vrstvy
// (terče, štěrkové lože) a kačírkový pás u okraje. Model mění jen příkaz slab.setEdgeStrip (jako AI).
// Jen za přepínačem plocha-strecha-p4.
import { drainageReport, type Slab } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

function Level({ s, slab }: { s: Session; slab: Slab }) {
  const r = drainageReport(s.model, slab);
  if (r.levelProblem)
    return (
      <p class="muted" data-testid="level-problem">
        Vyrovnávací vrstva: {r.levelProblem}.
      </p>
    );
  if (!r.level) return null;
  return (
    <div class="ib-row">
      <span class="muted">Vyrovnávací vrstva</span>
      <strong data-testid="level-thickness">
        {num(r.level.minThickness)}–{num(r.level.maxThickness)} mm, {num(r.level.volume)} m³
      </strong>
    </div>
  );
}

function EdgeStrip({ s, slab }: { s: Session; slab: Slab }) {
  const strip = drainageReport(s.model, slab).edgeStrip;
  return (
    <>
      <label title="Pás kačírku podél okraje střechy (zelená střecha); 0 = bez pásu">
        Kačírkový pás (mm)
        <NumberInput
          testid="edge-strip-width"
          value={slab.edgeStrip?.width ?? 0}
          onSet={(v) => s.run('slab.setEdgeStrip', { slabId: slab.id, width: v })}
        />
      </label>
      {strip && (
        <div class="ib-row">
          <span class="muted">Pás / vnitřní plocha</span>
          <strong data-testid="edge-strip-areas">
            {num(strip.strip)} m² / {num(strip.inner)} m²
          </strong>
        </div>
      )}
    </>
  );
}

export function SlabRoofP4({ s, slab }: { s: Session; slab: Slab }) {
  return (
    <>
      <Level s={s} slab={slab} />
      <EdgeStrip s={s} slab={slab} />
    </>
  );
}
