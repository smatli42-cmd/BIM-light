// Panel Obrys dílu v okně Editoru 2D (PS7, stavy E1 a E2 makety): kontrola nakresleného obrysu, co se stane při
// změně měr a kam se obrys vytáhne. Volby jsou hned příkaz (Zahodit je vrátí s kresbou), obrys uloží až Hotovo.
import { contourBox, type Block2D, type CustomTemplate, type PartDef, type PartShape } from '@bim-light/core';
import { outlineUnderlay } from '../../session/part-outline.ts';
import { liveProfileCheck } from '../../session/profile-check.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Segments } from '../template-editor/inputs.tsx';
import { AXES } from '../template-editor/ShapeFields.tsx';

const mm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

const HOLE = 'Obrys dílu nemůže mít otvor – přidej do šablony díl Výřez.';

/** ✓ uzavřený obrys s rozměrem, nebo hlášky s místem (na plátně červené kroužky). */
function Check({ s, b, fit }: { s: Session; b: Block2D; fit: string }) {
  const r = liveProfileCheck(s.model, b.id);
  if (!r || 'path' in r) return null;
  const issues = r.ok ? (r.contour.holes?.length ? [HOLE] : []) : r.issues.map((i) => i.message);
  if (!r.ok || issues.length)
    return (
      <div class="ed2-part-bad" data-testid="part-outline-check">
        {issues.map((m) => (
          <p key={m}>{m}</p>
        ))}
      </div>
    );
  const k = contourBox(r.contour);
  const [w, h] = [k.x1 - k.x0, k.y1 - k.y0];
  const f = outlineUnderlay(s);
  const other = f && fit === 'stretch' && (Math.abs(f.w.value - w) > 0.5 || Math.abs(f.h.value - h) > 0.5);
  return (
    <div class="ed2-part-ok" data-testid="part-outline-check">
      <Icon name="tpl-ok" size={17} />
      <span>
        <strong>Uzavřený obrys</strong> {mm(w)} × {mm(h)} mm
        {other && `, natáhne se na ${mm(f.w.value)} × ${mm(f.h.value)}`}
      </span>
    </div>
  );
}

/** Kterými dvěma mírami se obrys natahuje. */
const STRETCHED = { z: 'šířce nebo hloubce', y: 'šířce nebo výšce', x: 'hloubce nebo výšce' } as const;

export function PartOutlinePanel(x: { s: Session; b: Block2D; t: CustomTemplate; p: PartDef }) {
  const { s, b, t, p } = x;
  const shape = p.shape;
  if (shape.kind !== 'extrusion') return null;
  const set = (patch: Partial<typeof shape>) =>
    s.run('itemTemplate.setPart', { id: t.id, partId: p.id, shape: { ...shape, ...patch } as PartShape });
  return (
    <section class="ed2-side-sec ed2-part tpl-panel" data-testid="part-outline">
      <h3>
        <Icon name="part-extrusion" size={18} /> Obrys dílu
      </h3>
      <Check s={s} b={b} fit={shape.fit} />
      <span class="tpl-fl">Při změně měr</span>
      <Segments
        value={shape.fit}
        testid="part-outline-fit"
        label="Při změně měr"
        items={[
          ['stretch', 'Natáhnout s dílem'],
          ['exact', 'Držet přesný tvar'],
        ]}
        on={(fit) => set({ fit: fit as typeof shape.fit })}
      />
      <span class="tpl-fl">Vytáhnout</span>
      <Segments
        value={shape.axis}
        testid="part-outline-axis"
        label="Vytáhnout"
        items={AXES}
        on={(axis) => set({ axis: axis as typeof shape.axis })}
      />
      <p class="tpl-msg">
        {`Hotovo obrys uloží do dílu ${p.name}. `}
        {shape.fit === 'stretch'
          ? `Při jiné ${STRETCHED[shape.axis]} se natáhne do modrého rámečku.`
          : 'Při jiných mírách si nechá nakreslené rozměry.'}
      </p>
    </section>
  );
}
