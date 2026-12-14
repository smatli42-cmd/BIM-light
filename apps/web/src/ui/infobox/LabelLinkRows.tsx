// Popiska nábytku v info boxu (I1c, STAV-interier I1c 6; jen ?flags=i1c): které údaje kusu popiska ukazuje
// (označení, název, rozměry, materiál, místnost) a zrušení vazby. Jeden příkaz draft.update (jako AI).
import { LABEL_FIELD_NAMES, LABEL_FIELDS, type LabelField, type LabelLink } from '@bim-light/core';
import { flag } from '../../flags.ts';

export function LabelLinkRows({
  link,
  on,
}: {
  link: LabelLink | undefined;
  on: (p: Record<string, unknown>) => void;
}) {
  if (!link || !flag('i1c')) return null;
  const set = (k: LabelField, yes: boolean) => {
    const fields = LABEL_FIELDS.filter((x) => (x === k ? yes : link.fields.includes(x)));
    if (fields.length) on({ link: { elementId: link.elementId, fields } });
  };
  return (
    <fieldset data-testid="draft-label-link">
      <legend>Popiska nábytku – údaje</legend>
      {LABEL_FIELDS.map((k) => (
        <label key={k} class="check">
          <input
            type="checkbox"
            data-testid={`draft-link-${k}`}
            checked={link.fields.includes(k)}
            onChange={(e) => set(k, e.currentTarget.checked)}
          />
          {LABEL_FIELD_NAMES[k]}
        </label>
      ))}
      <button data-testid="draft-link-off" onClick={() => on({ link: null })}>
        Zrušit vazbu (text pevný)
      </button>
    </fieldset>
  );
}
