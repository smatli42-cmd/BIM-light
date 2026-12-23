// Záhlaví editoru šablony (schválená maketa): název velkého pohledu, zkoušené hodnoty s návratem na výchozí, tlačítko
// Zkouška rozsahů se stavem a Další ▾. Hotovo tu není – každá změna platí hned a vrátí ji Zpět.
import { SEATING_NAMES, type CustomTemplate, type SeatingKind } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import {
  resetTrial,
  liveDraft,
  setTemplateUi,
  templateFlex,
  templateUi,
  trialOf,
  type TplViewKind,
} from '../../session/template-editor.ts';
import { activate } from '../../session/windows.ts';
import { Icon } from '../icons/Icon.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { counterKind, seatingKinds } from './counter.ts';
import { Pick } from './inputs.tsx';
import { TemplateMenu } from './TemplateMenu.tsx';
import { count, paramText } from './texts.ts';

export const VIEW_LABEL: Readonly<Record<TplViewKind, string>> = {
  plan: 'Půdorys',
  front: 'Zepředu',
  side: 'Z boku',
  '3d': '3D',
};

function Trial({ s, t }: { s: Session; t: CustomTemplate }) {
  const list = Object.entries(trialOf(t)).flatMap(([k, v]) => {
    const p = t.params.find((x) => x.key === k);
    return p ? [`${k} ${paramText(p, v)}`] : [];
  });
  if (!list.length) return null;
  const text = list.length > 3 ? `${list.slice(0, 2).join(', ')} a další` : list.join(', ');
  return (
    <span class="tpl-trial" data-testid="tpl-trial" title={list.join(', ')}>
      <span>
        Zkouším <b>{text}</b>
      </span>
      <button
        type="button"
        class="btn btn-sm"
        data-testid="tpl-trial-reset"
        onClick={() => resetTrial(s, t.id)}
      >
        Vrátit výchozí
      </button>
    </span>
  );
}

function FlexButton({ s, t }: { s: Session; t: CustomTemplate }) {
  const u = templateUi(t.id);
  const wait = liveDraft(t) ? 'Nejdřív oprav vzorec' : t.parts.length ? '' : 'Šablona zatím nemá žádný díl';
  const n = wait ? 0 : templateFlex(s, t).findings.length;
  return (
    <button
      type="button"
      class="btn btn-sm tpl-flexbtn"
      data-testid="tpl-flex"
      aria-pressed={u.flex}
      disabled={!!wait}
      title={wait || 'Vyzkouší nejmenší, výchozí a největší hodnotu každé míry'}
      onClick={() => setTemplateUi(s, t.id, { flex: !u.flex })}
    >
      {wait ? (
        <Icon name="tpl-range" size={16} />
      ) : n ? (
        <i class="tpl-dotw" />
      ) : (
        <Icon name="tpl-ok" size={16} />
      )}
      {`Zkouška rozsahů${n ? ` · ${count(n, 'nález', 'nálezy', 'nálezů')}` : ''}`}
    </button>
  );
}

/** Deska v náhledu: které osazení ukázat, nebo bez desky (celý tvar); jen u předmětu s osazením. */
function CounterPick({ s, t }: { s: Session; t: CustomTemplate }) {
  const kinds = seatingKinds(t);
  if (!kinds.length) return null;
  return (
    <span class="tpl-counter" title="Kus desky v náhledu ukáže, jak předmět sedí; do šablony se neukládá">
      Deska
      <Pick
        value={counterKind(t) ?? 'none'}
        testid="tpl-counter"
        label="Deska v náhledu"
        items={[...kinds.map((k) => [k, SEATING_NAMES[k]] as const), ['none', 'Bez desky']]}
        on={(v) => setTemplateUi(s, t.id, { counter: v as SeatingKind | 'none' })}
      />
    </span>
  );
}

export function TemplateHead(p: { s: Session; t: CustomTemplate; index: number; suffix: string }) {
  const { s, t } = p;
  return (
    <EditorHead
      title={VIEW_LABEL[templateUi(t.id).view]}
      titleTestid={`tpl-view-title${p.suffix}`}
      note={<Trial s={s} t={t} />}
      onMouseDown={() => activate(s, p.index)}
      actions={
        <>
          <CounterPick s={s} t={t} />
          <FlexButton s={s} t={t} />
        </>
      }
      moreTestid="tpl-head-more"
      more={(close) => <TemplateMenu s={s} t={t} close={close} prefix="tpl-head" />}
    />
  );
}
