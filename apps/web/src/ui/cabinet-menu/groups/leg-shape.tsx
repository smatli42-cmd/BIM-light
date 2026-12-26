// Tvar nohy stolu (menu nábytku E7): sklon a zúžení profilu, nebo noha z AI ze šablony. Každá volba je
// cabinet.setTableLeg na vybranou nohu nebo na všechny.
import { MAX_TILT, partTemplateId, type LegShape } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import { PART_TILE, partTiles } from '../../cabinet-panel/part-pic.tsx';
import type { MenuCtx } from '../ctx.ts';
import { aiPart } from '../open.ts';
import { Act, Grid, Note, Section, Tile } from '../parts.tsx';

interface P {
  readonly x: MenuCtx;
  readonly of: string;
  readonly shape: LegShape;
  readonly set: (p: Record<string, unknown>) => void;
}

/** Sklon a šířka u podlahy; šířka profilu = noha se nezužuje. */
export function LegSlant({ of, shape, set }: P) {
  if (shape.typeId) return null;
  const splay = shape.tilt > 0 && shape.tip < shape.width;
  return (
    <Section title="Sklon a zúžení">
      <div class="cp-row3">
        <Num
          label="Sklon"
          testid="cm-leg-tilt"
          of={of}
          unit="°"
          value={shape.tilt}
          on={(v) => set({ tilt: Math.min(MAX_TILT, Math.max(0, v)) })}
        />
        <Num
          label="Šířka dole"
          testid="cm-leg-tip"
          of={of}
          value={shape.tip}
          on={(v) => set({ tip: v === shape.width ? 0 : v })}
        />
      </div>
      <div class="cm-tlac">
        <Act
          testid="cm-leg-splay"
          on={splay}
          run={() => set(splay ? { tilt: 0, tip: 0 } : { tilt: 8, tip: Math.round(shape.width * 0.6) })}
        >
          Šikmá a kuželová
        </Act>
      </div>
      <Note>Pata stojí na místě, vršek se nakloní ke středu stolu.</Note>
    </Section>
  );
}

/** Nohy z AI: díly projektu a vzory; druhé kliknutí vrátí nohu z profilu. */
export function LegParts({ x, shape, set }: P) {
  const m = x.s.model;
  const now = partTemplateId(m, shape.typeId, 'leg');
  return (
    <Section title="Noha z AI">
      <Grid>
        {partTiles(m, 'leg').map((t) => {
          const id = t.v.slice(PART_TILE.length);
          return (
            <Tile
              key={id}
              testid={`cm-leg-part-${id}`}
              name={t.name}
              note={t.note ?? 'můj díl'}
              pic={t.pic}
              on={id === now}
              run={() => set({ part: id === now ? null : { template: id } })}
            />
          );
        })}
      </Grid>
      <div class="cm-tlac">
        <Act testid="cm-leg-ai" run={() => aiPart(x, 'noha')}>
          Vlastní noha od AI
        </Act>
      </div>
      {shape.typeId && <Note>Sklon a zúžení má noha ve svém tvaru. Profil nahoře ji vrátí na profil.</Note>}
    </Section>
  );
}
