// Míry stylu čela (maketa Vzhled čel › Míry stylu): rám, výplň, lamely, sklo, spoj a materiály. Styl je společný pro
// projekt – změna platí pro všechna čela, která ho mají.
import { GLASS_KINDS, GLASS_NAMES, type FrameFrontSpec, type FrontStyle } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { Num, Select } from '../../cabinet-panel/fields.tsx';
import { MaterialRow } from '../../item-place/MaterialRow.tsx';
import { plural } from '../../cabinet-panel/summary.ts';
import { Note, Section, Tabs } from '../parts.tsx';

type Set = (p: Record<string, unknown>) => void;
const GLASS = GLASS_KINDS.map((k) => [k, GLASS_NAMES[k]] as const);
const INFILLS = [
  ['panel', 'Deska'],
  ['glass', 'Sklo'],
  ['slats', 'Lamely'],
] as const;
const JOINTS = [
  ['miter', 'Na pokos'],
  ['butt', 'Na čep'],
] as const;

const Glass = ({ value, set }: { value: string; set: Set }) => (
  <Select label="Sklo" testid="cm-style-glass" value={value} items={GLASS} on={(glass) => set({ glass })} />
);

/** Lamely: šířka a rozteč (osová vzdálenost); mezera se dopočítá. */
function Slats({ f, set, of }: { f: FrameFrontSpec; set: Set; of: string }) {
  const i = f.infill;
  if (i.kind !== 'slats') return null;
  return (
    <div class="cp-row3">
      <Num
        label="Šířka lamely"
        testid="cm-style-slat"
        of={of}
        value={i.width}
        on={(v) => set({ slatWidth: v, slatGap: Math.max(0, i.width + i.gap - v) })}
      />
      <Num
        label="Rozteč lamel"
        testid="cm-style-pitch"
        of={of}
        value={i.width + i.gap}
        on={(v) => set({ slatGap: Math.max(0, v - i.width) })}
      />
    </div>
  );
}

function Frame({ f, set, of }: { f: FrameFrontSpec; set: Set; of: string }) {
  return (
    <>
      <div class="cp-row3">
        <Num
          label="Šířka rámu"
          testid="cm-style-stile"
          of={of}
          value={f.stile}
          on={(v) => set({ stile: v, ...(f.rail === f.stile && { rail: v }) })}
        />
        <Num label="Vlys nahoře" testid="cm-style-rail" of={of} value={f.rail} on={(rail) => set({ rail })} />
        <Num
          label="Tl. výplně"
          testid="cm-style-infill-t"
          of={of}
          value={f.infill.thickness}
          on={(infillThickness) => set({ infillThickness })}
        />
      </div>
      <Slats f={f} set={set} of={of} />
      <Tabs
        testid="cm-style-infill"
        label="Výplň rámu"
        value={f.infill.kind}
        items={INFILLS}
        on={(infill) => set({ infill })}
      />
      {f.infill.kind === 'glass' && <Glass value={f.infill.glass} set={set} />}
      <Tabs
        testid="cm-style-joint"
        label="Spoj rámu"
        value={f.joint}
        items={JOINTS}
        on={(joint) => set({ joint })}
      />
      {f.joint === 'butt' && (
        <div class="cp-row3">
          <Num
            label="Délka čepu"
            testid="cm-style-tenon"
            of={of}
            value={f.tenon}
            on={(tenon) => set({ tenon })}
          />
        </div>
      )}
    </>
  );
}

export function StyleFields({ s, style, others }: { s: Session; style: FrontStyle; others: number }) {
  const set: Set = (p) => s.run('frontStyle.update', { styleId: style.id, ...p });
  const infill = style.kind === 'frame' && style.infill.kind !== 'glass' ? style.infill : null;
  return (
    <Section title={`Míry stylu ${style.name}`}>
      <div class="cm-dnes">
        {others > 0 && (
          <Note>{`Styl mají ještě ${plural(others, 'další čelo', 'další čela', 'dalších čel')}, změní se s ním. Jen tady ho změníte přes Nový styl.`}</Note>
        )}
        {style.kind === 'frame' && <Frame f={style} set={set} of={style.id} />}
        {style.kind === 'glass' && (
          <>
            <Glass value={style.glass} set={set} />
            <div class="cp-row3">
              <Num
                label="Tloušťka skla"
                testid="cm-style-thickness"
                of={style.id}
                value={style.thickness}
                on={(thickness) => set({ thickness })}
              />
            </div>
          </>
        )}
        {style.kind === 'frame' && (
          <MaterialRow
            s={s}
            testid="cm-style-mat"
            label="Rám"
            value={style.materialId}
            on={(materialId) => set({ materialId })}
          />
        )}
        {infill && (
          <MaterialRow
            s={s}
            testid="cm-style-infill-mat"
            label={infill.kind === 'slats' ? 'Lamely' : 'Výplň'}
            value={infill.materialId ?? style.materialId}
            on={(infillMaterialId) => set({ infillMaterialId })}
          />
        )}
      </div>
    </Section>
  );
}
