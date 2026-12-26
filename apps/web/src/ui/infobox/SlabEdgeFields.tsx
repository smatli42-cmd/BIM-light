// Jedna hrana desky v info boxu (kontrola-menu 3): ke které čáře stěny je navázaná a s jakým odsazením.
// Hranu vybere klik těsně u ní v půdorysu nebo seznam. Tytéž příkazy jako nabídka hrany na pravé tlačítko.
import { SLAB_EDGE_REFERENCES, type Slab, type SlabEdge } from '@bim-light/core';
import { SelectTool } from '../../interaction/tools/select/select-tool.ts';
import { SlabEdgePickMode } from '../../interaction/tools/select/slab-edge-pick.ts';
import type { Session } from '../../session/session.ts';
import { setSlabEdge, slabEdgeOf } from '../../session/slab-edge.ts';
import { NumberInput } from '../NumberInput.tsx';
import { SLAB_REFERENCE_LABELS } from '../slab-reference.ts';

const state = (e: SlabEdge) =>
  e.link ? SLAB_REFERENCE_LABELS[e.link.reference] : e.detached ? 'odpojená' : 'volná';

function LinkFields(p: { s: Session; slab: Slab; edge: number; link: NonNullable<SlabEdge['link']> }) {
  const { s, slab, edge, link } = p;
  const wallId = link.wallIds[0];
  const set = (v: object) => s.run('slab.setEdgeLink', { slabId: slab.id, edge, wallId, ...v });
  return (
    <>
      <label>
        Čára stěny
        <select
          data-testid="slab-edge-reference"
          value={link.reference}
          onChange={(e) => set({ reference: e.currentTarget.value })}
        >
          {SLAB_EDGE_REFERENCES.map((r) => (
            <option key={r} value={r}>
              {SLAB_REFERENCE_LABELS[r]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Odsazení do desky (mm)
        <NumberInput testid="slab-edge-offset" value={link.offset} onSet={(offset) => set({ offset })} />
      </label>
    </>
  );
}

export function SlabEdgeFields({ s, slab }: { s: Session; slab: Slab }) {
  const edges = slab.edges ?? [];
  const at = slabEdgeOf(s, slab.id);
  const edge = at === null ? undefined : edges[at];
  const tool = s.tool;
  if (!edges.length) return null;
  return (
    <>
      <label>
        Hrana
        <select
          data-testid="slab-edge"
          value={at ?? ''}
          onChange={(e) => {
            const v = e.currentTarget.value;
            setSlabEdge(s, slab.id, v === '' ? null : Number(v));
          }}
        >
          <option value="">klikni u hrany, nebo vyber</option>
          {edges.map((x, i) => (
            <option key={i} value={i}>
              {i + 1}: {state(x)}
            </option>
          ))}
        </select>
      </label>
      {at !== null && edge?.link && <LinkFields key={at} s={s} slab={slab} edge={at} link={edge.link} />}
      {at !== null && tool instanceof SelectTool && (
        <button
          data-testid="slab-edge-wall"
          onClick={() => (tool.setMode(new SlabEdgePickMode(s, slab.id, at)), s.changed())}
        >
          {edge?.link ? 'Navázat na jinou stěnu…' : 'Navázat na stěnu…'}
        </button>
      )}
    </>
  );
}
