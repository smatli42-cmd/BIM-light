// Kaslík na trám při výběru myší (navrh-rovny-podhled.md): klik na jeho hranu ho vybere. Kaslík na trámu drží trám, posouvá se
// s ním; kaslík podle osy posune selection.move jako ostatní prvky. Body k tažení nemá, rozměr je v panelu.
import { beamBoxOutlines, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

export const BEAM_BOX_OPS = {
  ids: (s: Session) => s.selection.of('beamBoxIds'),
  select: (s: Session, id: Id) => s.selection.only('beamBoxIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('beamBoxIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { beamBoxIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (m: Model, id: Id): readonly Vec2[] => beamBoxOutlines(m, id)[0] ?? [],
};
