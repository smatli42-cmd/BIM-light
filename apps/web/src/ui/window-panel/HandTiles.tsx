// Otevírání kusu: levé, pravé (obrátí jen kusy, které stranu nemají) a otevírání na druhou stranu stěny.
import { panelsOf, type Operation } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { TileButton } from '../type-editor/shell/inputs.tsx';
import { seenOutside } from '../window-picture/parts.ts';
import { operationTile } from '../window-picture/tiles.ts';
import { TileRow } from './parts.tsx';
import { common, handNames, handSide, hasHand, type Hand, type Piece } from './pieces.ts';
import { thumb } from './views.ts';

/** Jak se otevírá křídlo na dlaždici: podle prvního otvíravého pole typu. */
const sideways = (p: Piece): Operation =>
  panelsOf(p.type.grid).find((q) => ['turn', 'tilt-turn', 'door'].includes(q.op))?.op ?? 'turn';

export function HandTiles({ s, list, ids }: { s: Session; list: readonly Piece[]; ids: string[] }) {
  const [first] = list;
  if (!first) return null;
  const names = handNames(list);
  const now = common(list.map(handSide));
  const pic = (h: Hand) =>
    list.every(hasHand)
      ? operationTile(sideways(first), h)
      : thumb(h === 'left' ? first.type : mirrored(first.type), 44, 40);
  /** Obrátí jen kusy, které stranu nemají. */
  const pick = (h: Hand) => {
    const other = list.filter((p) => handSide(p) !== h).map((p) => p.id);
    if (other.length) s.run('opening.flipFill', { openingIds: other, side: false, hand: true });
  };
  return (
    <TileRow label="Otevírání tohoto kusu" note="mezerník" k="op" v="el">
      {(['left', 'right'] as const).map((h) => (
        <TileButton
          key={h}
          testid={`window-hand-${h}`}
          on={now === h}
          label={names[h]}
          title={h === 'left' ? 'Závěsy podle typu' : 'Závěsy na druhé straně'}
          svg={pic(h)}
          onClick={() => pick(h)}
        />
      ))}
      <button
        type="button"
        class="fp-tile"
        data-testid="window-flip-side"
        title="Otevírání na druhou stranu stěny (dovnitř ↔ ven)"
        onClick={() => s.run('opening.flipFill', { openingIds: ids, side: true })}
      >
        <span class="fp-tile-pic wnp-flip">
          <Icon name="flip-side" size={26} />
        </span>
        <span class="fp-tile-name">obrátit</span>
      </button>
    </TileRow>
  );
}

const flipped = new WeakMap<Piece['type'], Piece['type']>();
/** Zrcadlený typ jen pro obrázek; drží se, ať se miniatura nekreslí znovu. */
function mirrored(t: Piece['type']): Piece['type'] {
  const known = flipped.get(t) ?? seenOutside(t);
  flipped.set(t, known);
  return known;
}
