// „Nová míra z této hodnoty“ (maketa S1) a nástroj Kóta míry: jméno nové míry a zápis příkazem
// itemTemplate.measureFrom – z pevného čísla dílu se stane míra šablony s dnešní hodnotou jako výchozí.
import { nameFromLabel, type CustomTemplate } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { setTemplateUi } from '../../session/template-editor.ts';
import { Button } from '../kit/Button.tsx';

export function NewMeasure(p: { s: Session; t: CustomTemplate; path: string; close: () => void }) {
  const { s, t, path } = p;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const add = () => {
    const label = ref.current?.value.trim() ?? '';
    if (!label) return;
    const names = [...t.params, ...(t.derived ?? [])].map((x) => x.key);
    const key = nameFromLabel(label, names);
    if (!s.run('itemTemplate.measureFrom', { id: t.id, path, key, label }).ok) return;
    p.close();
    setTemplateUi(s, t.id, { dimTool: false });
  };
  return (
    <form class="tpl-newm" onSubmit={(e) => (e.preventDefault(), add())}>
      <h5>Nová míra z této hodnoty</h5>
      <input
        ref={ref}
        class="tpl-fi"
        data-testid="tpl-new-measure"
        placeholder="Odsazení nohou"
        aria-label="Název míry"
      />
      <Button small kind="primary" testid="tpl-new-measure-ok" onClick={add}>
        Přidat míru
      </Button>
    </form>
  );
}
