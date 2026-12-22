// Popiska nábytku v info boxu (I1c, STAV-interier I1c 6): odkazová čára (i pro víc popisek najednou)
// a zrušení vazby. Obsah a vzhled má typ popisky. Jeden příkaz draft.update (jako AI).
import type { DraftShape } from '@bim-light/core';

type LabelShape = Extract<DraftShape, { kind: 'label' }>;
type On = (p: Record<string, unknown>) => void;

/** Odkazová čára: zaškrtnuto = objeví se sama, když je popiska mimo kus; různé popisky = neurčité. */
export function LabelLinkRows({ labels, on }: { labels: readonly LabelShape[]; on: On }) {
  const off = labels.filter((x) => x.leader === false).length;
  return (
    <fieldset data-testid="draft-label-link">
      <legend>Popiska nábytku</legend>
      <label class="check" title="Čára se objeví sama, když je celá popiska mimo kus.">
        <input
          type="checkbox"
          data-testid="draft-leader"
          checked={!off}
          ref={(el) => {
            if (el) el.indeterminate = off > 0 && off < labels.length;
          }}
          onChange={(e) => on({ leader: e.currentTarget.checked ? null : false })}
        />
        Odkazová čára
      </label>
      <button data-testid="draft-link-off" onClick={() => on({ link: null })}>
        Zrušit vazbu (text pevný)
      </button>
    </fieldset>
  );
}
