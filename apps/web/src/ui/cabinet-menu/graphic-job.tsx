// Grafika v ruce pod kartou nástroje (atyp A6): text, provedení, velikost a barva. Další grafika je převezme.
import { TECHNIQUES, TEXT_COLOR, SYMBOLS, type Cabinet, type GraphicJob } from '@bim-light/core';
import {
  graphicDraft,
  kindOfGraphic,
  redraftGraphic,
  type GraphicDraft,
} from '../../session/graphic-draft.ts';
import { patchPlaceTool } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { OptNum } from '../stair/StairFields.tsx';
import { InkField, Techniques, TextField } from './graphic-parts.tsx';
import { Note, Section } from './parts.tsx';

export function GraphicJobFields({ s, c, job }: { s: Session; c: Cabinet; job: GraphicJob }) {
  if (job.moving) return null;
  const { graphic: g } = job;
  const kind = kindOfGraphic(g);
  const d = graphicDraft(s, kind);
  const technique = g.technique ?? d.technique;
  const set = (p: Partial<GraphicDraft> & { words?: string }) =>
    patchPlaceTool(s, c.id, { job: redraftGraphic(s, job, p) });
  const first = kind === 'text' ? TEXT_COLOR : g.symbol ? SYMBOLS[g.symbol].color : '#000000';
  return (
    <>
      <Section title="Míry">
        {kind === 'text' && <TextField tid="cm-gr" value={g.text ?? ''} on={(words) => set({ words })} />}
        <div class="cp-row2 cm-popis">
          <OptNum
            label={kind === 'asset' ? 'Šířka' : 'Výška'}
            testid="cm-gr-size"
            value={d.size}
            placeholder="podle desky"
            on={(size) => (size === null || size >= 5) && set({ size })}
          />
        </div>
        {TECHNIQUES[technique].color && (
          <InkField tid="cm-gr" own={d.color} first={first} on={(color) => set({ color })} />
        )}
      </Section>
      <Techniques
        tid="cm-gr"
        value={technique}
        png={s.model.assets[g.assetId ?? '']?.kind === 'png'}
        on={(t) => set({ technique: t })}
      />
      <Note>Mezerník grafiku otočí o 90°. Chytá se osy a hran desky, Alt přichycení vypne.</Note>
    </>
  );
}
