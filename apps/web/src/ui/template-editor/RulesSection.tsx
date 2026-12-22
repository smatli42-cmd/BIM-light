// Sekce Vztahy a kontroly (schválená maketa S1): vztah = dopočítaná míra se vzorcem, kontrola = vzorec, který musí
// platit, a hláška u kusu. Zápis příkazy itemTemplate.setFormula, setRelation a setCheck.
import type { CustomTemplate } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateUi } from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { FieldMenu } from './FieldMenu.tsx';
import { FormulaField } from './FormulaField.tsx';
import { Labeled, TextInput } from './inputs.tsx';

/** Rozepsaná chyba smazaného pole zmizí s ním (kontroly se po smazání přečíslují). */
function dropDraft(s: Session, id: string, path: string) {
  if (templateUi(id).draft?.path.startsWith(path)) setTemplateUi(s, id, { draft: null });
}

interface Ctx {
  readonly s: Session;
  readonly t: CustomTemplate;
}

const Remove = ({ title, testid, on }: { title: string; testid: string; on: () => void }) => (
  <button type="button" class="tpl-x" title={title} aria-label={title} data-testid={testid} onClick={on}>
    <Icon name="trash" size={14} />
  </button>
);

function Relation({ s, t, name }: Ctx & { name: string }) {
  const path = `derived.${name}`;
  const testid = `tpl-rel-${name}`;
  return (
    <div class="tpl-rule" data-testid={`${testid}-row`}>
      <Labeled label="Vztah (dopočítaná míra)">
        <TextInput
          value={name}
          testid={`${testid}-key`}
          label="Jméno vztahu"
          on={(newKey) => newKey && s.run('itemTemplate.setRelation', { id: t.id, key: name, newKey })}
        />
      </Labeled>
      <Remove
        title={`Odebrat vztah ${name}`}
        testid={`${testid}-remove`}
        on={() =>
          s.run('itemTemplate.removeRelation', { id: t.id, key: name }).ok && dropDraft(s, t.id, path)
        }
      />
      <div class="tpl-full">
        <span class="tpl-fl">Vzorec</span>
        <FormulaField
          s={s}
          t={t}
          path={path}
          testid={testid}
          label={`Vzorec vztahu ${name}`}
          menu={<FieldMenu s={s} t={t} path={path} title={`Vztah ${name}`} testid={testid} />}
        />
      </div>
    </div>
  );
}

function Check({ s, t, index, message }: Ctx & { index: number; message: string }) {
  const path = `checks[${index}].formula`;
  const testid = `tpl-check-${index}`;
  const ref = useRef<HTMLDivElement>(null);
  const focus = templateUi(t.id).expanded === `check:${index}`;
  useEffect(() => void (focus && ref.current?.querySelector('input')?.focus()), [focus]);
  return (
    <div class="tpl-rule" data-testid={`${testid}-row`} ref={ref}>
      <span class="tpl-fl">Kontrola – co se má hlídat</span>
      <Remove
        title="Odebrat kontrolu"
        testid={`${testid}-remove`}
        on={() => s.run('itemTemplate.removeCheck', { id: t.id, index }).ok && dropDraft(s, t.id, 'checks[')}
      />
      <div class="tpl-full">
        <FormulaField
          s={s}
          t={t}
          path={path}
          testid={testid}
          label="Vzorec kontroly"
          result="check"
          wrap
          menu={<FieldMenu s={s} t={t} path={path} title="Vložit do kontroly" testid={testid} insert />}
        />
      </div>
      <div class="tpl-full">
        <Labeled label="Hláška u kusu">
          <TextInput
            value={message}
            testid={`${testid}-message`}
            label="Hláška u kusu"
            on={(v) => v && s.run('itemTemplate.setCheck', { id: t.id, index, message: v })}
          />
        </Labeled>
      </div>
    </div>
  );
}

/** Nová kontrola, která jistě platí: první délková míra je kladná – uživatel ji hned přepíše. */
export function addCheck(s: Session, t: CustomTemplate): boolean {
  const p = t.params.find((x) => x.unit === 'mm' && !x.options);
  const formula = p ? `${p.key} > 0` : '1 > 0';
  return s.run('itemTemplate.setCheck', { id: t.id, formula, message: 'Napiš, co má uživatel opravit.' }).ok;
}

function addRelation(s: Session, t: CustomTemplate) {
  const used = new Set([...t.params.map((p) => p.key), ...(t.derived ?? []).map((x) => x.key)]);
  let key = 'vztah';
  for (let n = 2; used.has(key); n++) key = `vztah_${n}`;
  s.run('itemTemplate.setRelation', { id: t.id, key, formula: 100 });
}

export function RulesSection({ s, t }: Ctx) {
  return (
    <>
      {(t.derived ?? []).map((x) => (
        <Relation key={x.key} s={s} t={t} name={x.key} />
      ))}
      {(t.checks ?? []).map((x, i) => (
        <Check key={i} s={s} t={t} index={i} message={x.message} />
      ))}
      <button type="button" class="tpl-act" data-testid="tpl-add-relation" onClick={() => addRelation(s, t)}>
        <Icon name="tpl-plus" size={16} />
        Přidat vztah
      </button>
      <button type="button" class="tpl-act" data-testid="tpl-add-check" onClick={() => addCheck(s, t)}>
        <Icon name="tpl-plus" size={16} />
        Přidat kontrolu
      </button>
    </>
  );
}
