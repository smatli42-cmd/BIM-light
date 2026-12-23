// „Přidat díl ▾“ (schválená maketa A8): nabídka tvarů podle registru druhů PART_KINDS – nový tvar v jádru se tu
// ukáže sám. Díl se postaví doprostřed kusu (itemTemplate.addPart) a rovnou se vybere.
import { PART_KINDS, type CustomTemplate, type PartKind } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../session/session.ts';
import { pickPart, setTemplateUi } from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { Pop } from './pop.tsx';
import { kindIcon } from './texts.ts';

/** Přidá díl druhu a vybere ho. */
export function addPart(s: Session, t: CustomTemplate, k: PartKind) {
  const r = s.run('itemTemplate.addPart', { id: t.id, kind: k.key });
  const partId = r.ok ? (r.output as { partId?: string } | undefined)?.partId : undefined;
  if (partId) pickPart(s, t.id, partId);
}

export const addPartHint = (k: PartKind) =>
  k.cut ? 'Vyřízne otvor do desky nebo dílce, na kterém kus stojí' : 'Postaví díl doprostřed kusu';

export function ShapeMenu(p: {
  s: Session;
  t: CustomTemplate;
  class: string;
  testid: string;
  extra?: ComponentChildren;
}) {
  const { s, t } = p;
  return (
    <Pop
      class={p.class}
      testid={p.testid}
      onToggle={(open) => setTemplateUi(s, t.id, { menu: open ? 'part' : null })}
      button={
        <>
          <Icon name="tpl-plus" size={16} />
          Přidat díl
          <Chevron />
        </>
      }
    >
      {(close) => (
        <>
          <h5>Přidat díl</h5>
          <div class="tpl-shp">
            {PART_KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                role="menuitem"
                data-testid={`tpl-shape-${k.key}`}
                title={addPartHint(k)}
                onClick={() => (close(), addPart(s, t, k))}
              >
                <Icon name={kindIcon(k.key)} size={22} />
                <span>{k.label}</span>
              </button>
            ))}
          </div>
          <p class="tpl-foot">Díl se postaví doprostřed kusu. Tvar jde později změnit.</p>
        </>
      )}
    </Pop>
  );
}
