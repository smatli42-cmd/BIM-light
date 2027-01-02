// Karta podmínky řádku „Jen když…“ (docs/navrh-editor-popisek.md 3.3): pole – porovnání – hodnota. Do typu se
// zapíše, až je úplná.
import type { FieldCondition, LabelTarget } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { ConditionFields, draftOf, ready } from './ConditionFields.tsx';

export function ConditionCard(p: {
  target: LabelTarget;
  value: FieldCondition | undefined;
  /** Hodnoty, které pole v projektu má. */
  hints: (field: string) => readonly string[];
  on: (c: FieldCondition | null) => void;
}) {
  const [draft, setDraft] = useState(draftOf(p.value));
  const done = ready(draft);
  return (
    <>
      <h5>Kreslit řádek, jen když</h5>
      <ConditionFields
        target={p.target}
        value={draft}
        on={setDraft}
        testid="label-when"
        hints={p.hints(draft.field)}
      />
      <div class="le-card-foot">
        {p.value && (
          <button
            type="button"
            class="ib5-link danger"
            data-testid="label-when-off"
            onClick={() => p.on(null)}
          >
            <Icon name="trash" size={16} /> Zrušit podmínku
          </button>
        )}
        <Button
          kind="primary"
          small
          testid="label-when-set"
          disabled={!done}
          onClick={() => done && p.on(done)}
        >
          Použít
        </Button>
      </div>
    </>
  );
}
