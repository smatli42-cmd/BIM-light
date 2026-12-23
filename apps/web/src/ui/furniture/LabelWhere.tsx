// „Popsat jen některé…“ (docs/navrh-editor-popisek.md 4 a P5, Revit Tag All s filtrem): karta s podmínkami, které
// musí kus splnit všechny, a volbou jedné popisky za stejné označení v místnosti. Vše dělá label.addAll.
import { allFurnitureFacts, labelValues, type Id, type Model } from '@bim-light/core';
import { useMemo, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Popover } from '../kit/Popover.tsx';
import { ConditionFields, draftOf, ready, type ConditionDraft } from '../label-editor/ConditionFields.tsx';
import { runFurnitureLabels } from './FurnitureLabels.tsx';
import '../../styles/label-editor.css';

const MAX = 6;

/** Různé hodnoty pole u nábytku projektu; u dlouhého seznamu (rozměry) našeptávač nepomůže. */
function hintsOf(m: Model, ids: readonly Id[], field: string): string[] {
  const all = new Set(ids.map((id) => String(labelValues(m, 'furniture', id)?.[field] ?? '').trim()));
  all.delete('');
  return all.size > 30 ? [] : [...all].sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }));
}

function Card(p: { s: Session; scope: { storeyId: Id } | { sectionId: Id }; close: () => void }) {
  const { s } = p;
  const [rows, setRows] = useState<readonly ConditionDraft[]>([draftOf(undefined, 'height')]);
  const [once, setOnce] = useState(false);
  const ids = useMemo(() => allFurnitureFacts(s.model).map((f) => f.id), [s.model]);
  const where = rows.map(ready);
  const full = where.every(Boolean);
  const run = () => {
    p.close();
    runFurnitureLabels(
      s,
      'label.addAll',
      { ...p.scope, ...(where.length && { where }), ...(once && { onePerMark: true }) },
      'Žádný další kus podmínku nesplňuje',
    );
  };
  return (
    <>
      <h5>Popsat jen nábytek, který splní</h5>
      <div class="le-wheres">
        {rows.map((d, i) => (
          <div class="le-where" key={i} data-testid={`label-where-row-${i}`}>
            <ConditionFields
              target="furniture"
              testid={`label-where-${i}`}
              value={d}
              hints={hintsOf(s.model, ids, d.field)}
              on={(next) => setRows(rows.map((r, j) => (j === i ? next : r)))}
            />
            {rows.length > 1 && (
              <button
                type="button"
                class="ib5-link"
                data-testid={`label-where-${i}-off`}
                onClick={() => setRows(rows.filter((_, j) => j !== i))}
              >
                <Icon name="trash" size={16} /> Zrušit podmínku
              </button>
            )}
          </div>
        ))}
      </div>
      {rows.length < MAX && (
        <button
          type="button"
          class="ib5-link"
          data-testid="label-where-add"
          onClick={() => setRows([...rows, draftOf({ field: 'kind', op: 'is' })])}
        >
          + A zároveň…
        </button>
      )}
      <label class="check" title="Tři stejné skříně A01 v místnosti dostanou jednu popisku">
        <input
          type="checkbox"
          data-testid="label-where-once"
          checked={once}
          onChange={(e) => setOnce(e.currentTarget.checked)}
        />
        Jen jednou za stejné označení v místnosti
      </label>
      <div class="le-card-foot">
        <Button kind="primary" small testid="label-where-run" disabled={!full} onClick={run}>
          Popsat
        </Button>
      </div>
    </>
  );
}

export function LabelWhere({ s, scope }: { s: Session; scope: { storeyId: Id } | { sectionId: Id } }) {
  return (
    <Popover
      card
      beside=".infobox"
      class="ib5-link"
      testid="label-where"
      title="Popíše jen kusy, které splní podmínku; popsaný kus další popisku nedostane"
      button={
        <>
          <Icon name="comp-tag" size={18} />
          Popsat jen některý nábytek…
        </>
      }
    >
      {(close) => <Card s={s} scope={scope} close={close} />}
    </Popover>
  );
}
