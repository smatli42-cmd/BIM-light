// Popiska nábytku v info boxu (I1c, STAV-interier I1c 6; kolečko 2026-12-22): odkazová čára (i pro víc popisek
// najednou), údaje vedle kolečka u jedné popisky a zrušení vazby. Jeden příkaz draft.update (jako AI).
import {
  LABEL_FIELD_NAMES,
  LABEL_FIELDS,
  type DraftShape,
  type LabelField,
  type LabelLink,
} from '@bim-light/core';

type LabelShape = Extract<DraftShape, { kind: 'label' }>;
type On = (p: Record<string, unknown>) => void;

/** Odkazová čára: zaškrtnuto = objeví se sama, když je kolečko mimo kus; různé popisky = neurčité. */
function LeaderCheck({ labels, on }: { labels: readonly LabelShape[]; on: On }) {
  const off = labels.filter((x) => x.leader === false).length;
  return (
    <label
      class="check"
      title="Čára se objeví sama, když je kolečko mimo kus. Vypnutá se neobjeví ani po posunu."
    >
      <input
        type="checkbox"
        data-testid="draft-leader"
        checked={!off}
        ref={(el) => {
          if (el) el.indeterminate = off > 0 && off < labels.length;
        }}
        onChange={(e) => on({ leader: e.currentTarget.checked })}
      />
      Odkazová čára
    </label>
  );
}

/** Údaje kusu: označení je v kolečku vždy, ostatní v řádcích vedle něj. */
function FieldChecks({ link, on }: { link: LabelLink; on: On }) {
  const set = (k: LabelField, yes: boolean) => {
    const fields = LABEL_FIELDS.filter((x) => (x === k ? yes : link.fields.includes(x)));
    on({ link: { elementId: link.elementId, fields } });
  };
  return (
    <>
      {LABEL_FIELDS.map((k) => (
        <label key={k} class="check">
          <input
            type="checkbox"
            data-testid={`draft-link-${k}`}
            checked={k === 'mark' || link.fields.includes(k)}
            disabled={k === 'mark'}
            onChange={(e) => set(k, e.currentTarget.checked)}
          />
          {LABEL_FIELD_NAMES[k]}
        </label>
      ))}
    </>
  );
}

export function LabelLinkRows({ labels, on }: { labels: readonly LabelShape[]; on: On }) {
  const link = labels.length === 1 ? labels[0]?.link : undefined;
  return (
    <fieldset data-testid="draft-label-link">
      <legend>Popiska nábytku</legend>
      <LeaderCheck labels={labels} on={on} />
      {link && <FieldChecks link={link} on={on} />}
      <button data-testid="draft-link-off" onClick={() => on({ link: null })}>
        Zrušit vazbu (text pevný)
      </button>
    </fieldset>
  );
}
