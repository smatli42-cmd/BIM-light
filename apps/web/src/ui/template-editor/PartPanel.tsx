// Panel vybraného dílu (schválená maketa A2, A3, A6): zpět na šablonu, název, tvar a materiál, pod nimi sekce Poloha
// a rozměr, Opakování a zrcadlení, Kdy se kreslí. Tvar, který editor nezná (novější verze), jen ukáže.
import { partKindOf, type CustomTemplate, type PartDef } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import {
  pickPart,
  liveDraft,
  setTemplateUi,
  templateEvaluation,
  templateUi,
  type PartSection,
} from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { draftOfPart } from './draft-of.ts';
import { FieldMenu } from './FieldMenu.tsx';
import { FormulaField } from './FormulaField.tsx';
import { TextInput } from './inputs.tsx';
import { duplicatePart, removePart } from './part-actions.ts';
import { PartPosition } from './PartPosition.tsx';
import { PartRepeat } from './PartRepeat.tsx';
import { PartWhen } from './PartWhen.tsx';
import { ShapeAndRole } from './ShapeAndRole.tsx';
import { SectionRow } from './SectionRow.tsx';
import { ShapeFields } from './ShapeFields.tsx';
import { count, partIcon, partKindText, positionText, repeatText, solidsOf, whenText } from './texts.ts';

export interface PartProps {
  readonly s: Session;
  readonly t: CustomTemplate;
  readonly p: PartDef;
}

function PartHead({ s, t, p }: PartProps) {
  const n = solidsOf(templateEvaluation(s, t), p.id).length;
  const [naming, setNaming] = useState(false);
  const rename = (name: string) => {
    if (name) s.run('itemTemplate.setPart', { id: t.id, partId: p.id, name });
    setNaming(false);
  };
  const sub = `díl · ${partKindText(p)}${n > 1 ? ` · ${count(n, 'kus', 'kusy', 'kusů')}` : ''}`;
  return (
    <header class="tpl-ph">
      <span class="tpl-hi">
        <Icon name={partIcon(p)} size={18} />
      </span>
      <div>
        {naming ? (
          <TextInput value={p.name} testid="tpl-part-name" label="Název dílu" on={rename} />
        ) : (
          <h4 data-testid="tpl-title">{p.name}</h4>
        )}
        <small data-testid="tpl-sub">{sub}</small>
      </div>
      <Dropdown class="tpl-dots" testid="tpl-part-more" title="Další volby dílu" right button={<Dots />}>
        {(close) => (
          <>
            <MenuItem
              icon="pen"
              label="Přejmenovat díl"
              testid="tpl-part-rename"
              onClick={() => (close(), setNaming(true))}
            />
            <MenuItem
              icon="copy"
              label="Kopie dílu"
              testid="tpl-part-copy"
              onClick={() => (close(), duplicatePart(s, t, p))}
            />
            <MenuItem
              icon="trash"
              label="Smazat díl"
              testid="tpl-part-delete"
              onClick={() => (close(), removePart(s, t, p))}
            />
          </>
        )}
      </Dropdown>
    </header>
  );
}

export const Dots = () => (
  <svg class="icon tpl-dots-i" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h.01M12 12h.01M19 12h.01" />
  </svg>
);

function Radius({ s, t, p }: PartProps) {
  if (p.shape.kind !== 'roundedBox') return null;
  const path = `parts.${p.id}.shape.r`;
  return (
    <div class="tpl-row wide">
      <span>Zaoblení</span>
      <span>
        <FormulaField
          s={s}
          t={t}
          path={path}
          testid="tpl-f-r"
          label="Zaoblení"
          menu={<FieldMenu s={s} t={t} path={path} title={`Zaoblení · díl ${p.name}`} testid="tpl-f-r" />}
        />
      </span>
    </div>
  );
}

function Sections(x: PartProps) {
  const { s, t, p } = x;
  const u = templateUi(t.id);
  const e = templateEvaluation(s, t);
  const bad = draftOfPart(t, p.id);
  const field = liveDraft(t)?.path.slice(`parts.${p.id}.`.length) ?? '';
  const where: PartSection = field === 'when' ? 'when' : field.startsWith('repeat.') ? 'rep' : 'pos';
  const section = (k: PartSection) => ({
    open: u.partOpen.has(k),
    testid: `tpl-ps-${k}`,
    bad: !!bad && where === k,
    toggle: () => {
      const next = new Set(u.partOpen);
      if (!next.delete(k)) next.add(k);
      setTemplateUi(s, t.id, { partOpen: next });
    },
  });
  const sum = (k: PartSection, text: string) => (bad && where === k ? bad : text);
  return (
    <>
      <SectionRow
        {...section('pos')}
        icon="move"
        title="Poloha a rozměr"
        sum={sum('pos', positionText(e, p))}
      >
        <PartPosition {...x} />
      </SectionRow>
      <SectionRow
        {...section('rep')}
        icon="array"
        title="Opakování a zrcadlení"
        sum={sum('rep', repeatText(p))}
      >
        <PartRepeat {...x} />
      </SectionRow>
      <SectionRow {...section('when')} icon="eye" title="Kdy se kreslí" sum={sum('when', whenText(p))}>
        <PartWhen {...x} />
      </SectionRow>
    </>
  );
}

export function PartPanel(x: PartProps) {
  const { s, t, p } = x;
  const known = partKindOf(p);
  return (
    <div class="tpl-panel" data-testid="tpl-part-panel" key={p.id}>
      <button type="button" class="tpl-cr" data-testid="tpl-back" onClick={() => pickPart(s, t.id, null)}>
        <Icon name="tpl-back" size={14} />
        <span>{t.name}</span>
      </button>
      <PartHead {...x} />
      <div class="tpl-pf">
        <ShapeAndRole {...x} />
        <Radius {...x} />
        {known && <ShapeFields {...x} />}
        {!known && (
          <p class="tpl-msg" data-testid="tpl-unknown-kind">
            Tenhle tvar editor zatím neumí upravit – jen ho ukazuje. Poloha a podmínka jdou změnit.
          </p>
        )}
      </div>
      <Sections {...x} />
    </div>
  );
}
