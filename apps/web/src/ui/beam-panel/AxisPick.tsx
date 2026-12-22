// Osa trámu v průřezu (maketa panelu trámů, pravidlo 5): klik na jeden z devíti bodů průřezu nastaví zarovnání
// svisle i vodorovně jedním příkazem. Plocha kliku je třetina obrázku, ne jen tečka; mřížka se otáčí s průřezem.
import { BEAM_H_ALIGNS, BEAM_V_ALIGNS, type BeamHAlign, type BeamVAlign } from '@bim-light/core';
import { rem } from '../field-picture/solids.ts';
import { useActiveField } from '../field-picture/FieldScope.tsx';
import { Figure } from '../field-picture/Preview.tsx';
import { axisZones, sectionFit, sectionPicture, type SectionInput } from './dia-section.ts';
import { H_TEXT, V_TEXT } from './texts.ts';

const SIZE = 84;
const POINTS = BEAM_V_ALIGNS.flatMap((v) => BEAM_H_ALIGNS.map((h): [BeamVAlign, BeamHAlign] => [v, h]));
/** Posun ve mřížce 3 × 3 šipkami. */
const STEP: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };

/** Šipky přenesou fokus na sousední bod (výběr až Enter nebo mezerník); do výkresu nesmí, posunuly by trám. */
function moveFocus(e: KeyboardEvent, i: number) {
  const step = STEP[e.key];
  if (step === undefined || !(e.currentTarget instanceof HTMLElement)) return;
  e.preventDefault();
  e.stopPropagation();
  const next = i + step;
  if (Math.abs(step) === 1 && Math.floor(next / 3) !== Math.floor(i / 3)) return;
  const all = e.currentTarget.parentElement?.querySelectorAll('button');
  all?.[next]?.focus();
}

export function AxisPick(p: {
  sec: SectionInput;
  /** Vybrané trámy mají osu různě – žádný bod není vybraný. */
  mixed: boolean;
  onPick: (v: BeamVAlign, h: BeamHAlign) => void;
}) {
  const size = { w: SIZE, h: SIZE, bare: true, noAxis: p.mixed };
  const { bw, bh, c } = sectionFit(p.sec, size);
  const keys = useActiveField()?.keys ?? [];
  const zones = (n: number) => axisZones(SIZE, n).map(rem).join(' ');
  const current = p.mixed ? -1 : POINTS.findIndex(([v, h]) => v === p.sec.v && h === p.sec.hh);
  const axisX = c[0] + { left: -bw / 2, center: 0, right: bw / 2 }[p.sec.hh];
  const axisY = c[1] + { top: -bh / 2, center: 0, bottom: bh / 2 }[p.sec.v];
  return (
    <span class="bmp-axis">
      <Figure svg={sectionPicture(p.sec, size)} keys={keys} />
      <span
        class="bmp-points"
        role="radiogroup"
        aria-label="Osa trámu v průřezu"
        style={{
          gridTemplateColumns: zones(bw),
          gridTemplateRows: zones(bh),
          transform: `rotate(${p.sec.rot}deg)`,
          transformOrigin: `${rem(axisX)} ${rem(axisY)}`,
        }}
      >
        {POINTS.map(([v, h], i) => (
          <button
            key={`${v}-${h}`}
            type="button"
            class="bmp-point"
            role="radio"
            aria-checked={i === current}
            aria-label={`${V_TEXT[v]}, ${H_TEXT[h]}`}
            title={`${V_TEXT[v]} · ${H_TEXT[h]}`}
            tabIndex={i === Math.max(0, current) ? 0 : -1}
            data-testid={`beam-axis-${v}-${h}`}
            onKeyDown={(e) => moveFocus(e, i)}
            onClick={() => i !== current && p.onPick(v, h)}
          />
        ))}
      </span>
    </span>
  );
}
