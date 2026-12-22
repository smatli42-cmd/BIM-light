// Sekce Díly (schválená maketa A1, A5): řádek = ikona tvaru, název × počet kusů, rozměry a podmínka kreslení; klik
// díl vybere stejně jako klik v kresbě. Prázdná šablona nabídne jen Přidat díl.
import type { CustomTemplate, PartDef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickPart, templateEvaluation, templateUi } from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { draftOfPart } from './draft-of.ts';
import { ShapeMenu } from './ShapeMenu.tsx';
import { partIcon, partSize, solidsOf, whenText } from './texts.ts';

function PartRow({ s, t, p }: { s: Session; t: CustomTemplate; p: PartDef }) {
  const e = templateEvaluation(s, t);
  const n = solidsOf(e, p.id).length;
  const bad = draftOfPart(t, p.id);
  const text = bad ?? `${partSize(e, p)}${p.when === undefined ? '' : ` · ${whenText(p)}`}`;
  return (
    <button
      type="button"
      class={`tpl-lr${bad ? ' bad' : ''}${templateUi(t.id).part === p.id ? ' on' : ''}`}
      data-testid={`tpl-part-${p.id}`}
      onClick={() => pickPart(s, t.id, p.id)}
    >
      <span class="tpl-th">
        <Icon name={partIcon(p)} size={18} />
      </span>
      <span class="tpl-lt">
        <b>
          {p.name}
          {n > 1 && <small>{` × ${n}`}</small>}
        </b>
        <small title={text}>{text}</small>
      </span>
      <Icon name="chevron-right" size={12} />
    </button>
  );
}

export function PartsSection({ s, t }: { s: Session; t: CustomTemplate }) {
  if (!t.parts.length)
    return (
      <>
        <p class="tpl-msg">Zatím žádný díl. Vyber tvar a díl se postaví doprostřed.</p>
        <ShapeMenu s={s} t={t} class="btn btn-sm tpl-wide" testid="tpl-add-part" />
      </>
    );
  return (
    <>
      {t.parts.map((p) => (
        <PartRow key={p.id} s={s} t={t} p={p} />
      ))}
      <ShapeMenu s={s} t={t} class="tpl-act" testid="tpl-add-part" />
    </>
  );
}
