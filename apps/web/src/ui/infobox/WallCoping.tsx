// Oplechování koruny v info boxu stěny (STAV-plocha-strecha P2): zapnout / zrušit, materiál
// plechu, přesahy vně a dovnitř, spád do střechy; u atiky výška koruny nad povrchem střechy a nálezy kontroly.
// Model mění jen příkaz wall.setCoping (jako AI), údaje dává dotaz wall.coping.
import { wallCopingReport, type Wall, type WallCoping } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';

const INFO =
  'Plech na koruně atiky nebo zídky: přesah za líce, spád koruny do střechy (vnitřní hrana níž), okapní ' +
  'nosy. „Dovnitř“ = strana navázané ploché střechy. Výkres střechy a řez ho kreslí, IFC IfcCovering COPING.';

const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

function Parapet({ s, wall }: { s: Session; wall: Wall }) {
  const r = wallCopingReport(s.model, wall);
  return (
    <>
      {r.parapet.map((p) => (
        <div class="ib-row" key={p.slabId}>
          <span class="muted">Atika nad střechou</span>
          <strong data-testid="parapet-above">{num(p.aboveSurface)} mm</strong>
        </div>
      ))}
      {r.issues.map((i, k) => (
        <p class="muted" key={k} data-testid="parapet-issue">
          ⚠ {i.message}
        </p>
      ))}
    </>
  );
}

/** Materiál, přesahy a spád zapnutého oplechování. */
function CopingFields(p: { s: Session; coping: WallCoping; set: (c: Record<string, unknown>) => void }) {
  const { coping: c, set } = p;
  const metals = Object.values(p.s.model.materials).filter((m) => m.category === 'Kov');
  return (
    <>
      <label>
        Materiál
        <select
          data-testid="coping-material"
          value={c.materialId}
          onChange={(e) => set({ materialId: e.currentTarget.value })}
        >
          {metals.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Přesah vně (mm)
        <NumberInput testid="coping-outside" value={c.outside} onSet={(v) => set({ outside: v })} />
      </label>
      <label>
        Přesah dovnitř (mm)
        <NumberInput testid="coping-inside" value={c.inside} onSet={(v) => set({ inside: v })} />
      </label>
      <label>
        Spád do střechy (°)
        <NumberInput testid="coping-slope" value={c.slope} onSet={(v) => set({ slope: v })} />
      </label>
    </>
  );
}

export function WallCopingSection({ s, walls }: { s: Session; walls: Wall[] }) {
  const w = walls[0];
  if (!w) return null;
  const ids = walls.map((x) => x.id);
  const set = (coping: Record<string, unknown> | null) => s.run('wall.setCoping', { wallIds: ids, coping });
  const c = w.coping;
  // Přesah, spád a materiál jen stěnám s oplechováním; ostatním ho dá až zaškrtnutí.
  const change = (coping: Record<string, unknown>) =>
    s.run('wall.setCoping', { wallIds: walls.filter((x) => x.coping).map((x) => x.id), coping });
  return (
    <Section title="Oplechování koruny" info={INFO} testid="wall-coping">
      <label class="check">
        <input
          type="checkbox"
          data-testid="coping-on"
          checked={!!c}
          onChange={(e) => set(e.currentTarget.checked ? {} : null)}
        />
        Oplechování
      </label>
      {c && <CopingFields s={s} coping={c} set={change} />}
      {walls.length === 1 && <Parapet s={s} wall={w} />}
    </Section>
  );
}
