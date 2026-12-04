// „Převést na stěnu“ u vybrané uzavřené 2D čáry (STAV-steny-tvar, vzor Archicad – převod obrysu na prvek):
// uzavřená řetězová čára, obdélník, kružnice nebo obrys šrafy → stěna z obrysu (jeden materiál).
import type { DraftItem } from '@bim-light/core';
import { newWallParams } from '../../session/new-wall-height.ts';
import type { Session } from '../../session/session.ts';

export const isClosedDraft = (d: DraftItem): boolean =>
  d.owner.kind === 'storey' &&
  (d.shape.kind === 'circle' ||
    d.shape.kind === 'hatch' ||
    (d.shape.kind === 'polyline' && d.shape.path.closed));

/** Typ pro stěnu z obrysu: typ nástroje Stěna, má-li jednu vrstvu, jinak první jednovrstvý typ. */
export function outlineTypeId(s: Session): string {
  const one = (id: string) => s.model.wallTypes[id]?.bands.every((b) => b.layers.length === 1) ?? false;
  if (one(s.wallTypeId)) return s.wallTypeId;
  return Object.values(s.model.wallTypes).find((t) => one(t.id))?.id ?? s.wallTypeId;
}

export function DraftToWall({ s, d }: { s: Session; d: DraftItem }) {
  if (!isClosedDraft(d)) return null;
  const convert = () => {
    const r = s.run('wall.fromDraft', {
      draftId: d.id,
      typeId: outlineTypeId(s),
      height: newWallParams(s).height,
    });
    if (r.ok) s.toast('Čára převedena na stěnu z obrysu.');
  };
  return (
    <button
      data-testid="draft-to-wall"
      title="Stěna z obrysu (jeden materiál), čára zůstane"
      onClick={convert}
    >
      Převést na stěnu
    </button>
  );
}
