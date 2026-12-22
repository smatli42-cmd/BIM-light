// Osazení předmětu do nábytku v info boxu (základ 19, uživatel 2026-12-22): na desku / zapuštěné / pod desku u typu
// i v nástroji Předmět před vložením. Ukáže se jen předmětu, který jde zapustit; míra nad deskou jen u zapuštěného.
import {
  aboveFixed,
  fullParams,
  maxAbove,
  resolveSeating,
  SEATING_NAMES,
  seatingClashes,
  typeTemplate,
  type Item,
  type ItemParams,
  type ItemTemplate,
  type ItemType,
  type Seating,
  type SeatingKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num, Seg } from '../stair/StairFields.tsx';
import { SeatedPreview } from './SeatedPreview.tsx';

export function SeatingFields(p: {
  t: ItemTemplate;
  params: ItemParams;
  value: Seating | undefined;
  testid: string;
  on: (s: Seating) => void;
}) {
  const now = resolveSeating(p.t, p.value, p.params);
  const kinds = p.t.seating?.kinds ?? [];
  const fixed = aboveFixed(p.t, p.params);
  // Jediná možnost bez míry (průchodka, blok zásuvek): není co volit.
  if (!now || (kinds.length < 2 && fixed)) return null;
  return (
    <>
      {kinds.length > 1 && (
        <label>
          Osazení do desky
          <Seg
            testid={p.testid}
            value={now.kind}
            items={kinds.map((k) => [k, SEATING_NAMES[k]] as const)}
            on={(kind) => p.on({ kind: kind as SeatingKind })}
          />
        </label>
      )}
      {now.kind === 'recessed' && !fixed && (
        <div title={`Kolik mm okraje zůstane nad deskou: 0 = do roviny, nejvíc ${maxAbove(p.t, p.params)}`}>
          <Num
            label="Nad deskou (mm)"
            testid={`${p.testid}-above`}
            value={now.above ?? 0}
            on={(above) => p.on({ kind: 'recessed', above })}
          />
        </div>
      )}
    </>
  );
}

/** Osazení typu vybraného kusu a upozornění, že zapuštěná část naráží do skříňky. */
export function TypeSeating({ s, type, it }: { s: Session; type: ItemType; it: Item }) {
  const t = typeTemplate(s.model, type);
  return (
    <>
      <SeatedPreview
        t={t}
        params={fullParams(t, type.params)}
        value={type.seating}
        testid="item-type-preview"
      />
      <SeatingFields
        t={t}
        params={type.params}
        value={type.seating}
        testid="item-seating"
        on={(seating) => s.run('itemType.update', { typeId: type.id, seating })}
      />
      {seatingClashes(s.model, { itemId: it.id }).map((c) => (
        <p key={c.cabinetId} class="muted" data-testid="item-seating-clash">
          ⚠ {c.message}
        </p>
      ))}
    </>
  );
}
