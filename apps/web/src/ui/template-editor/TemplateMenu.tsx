// Nabídka šablony (Další ▾ v záhlaví a ⋯ v panelu): vložit kus do půdorysu, export, kopie a smazání – příkazy
// a funkce jsou tytéž jako v info boxu předmětu.
import type { CustomTemplate } from '@bim-light/core';
import { itemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { showPlanTab } from '../../session/tabs.ts';
import { openTemplateEditor } from '../../session/template-editor.ts';
import { exportTemplate } from '../item/TemplateShare.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { templateUses } from './texts.ts';

/** Zpět do půdorysu s nástrojem Předmět a touto šablonou. */
export function placeTemplate(s: Session, t: CustomTemplate) {
  showPlanTab(s, s.active, { kind: 'plan', id: s.viewId });
  Object.assign(itemDefaults(s), { template: t.id, typeId: null });
  s.setTool('item');
}

function duplicate(s: Session, t: CustomTemplate) {
  const r = s.run('itemTemplate.duplicate', { id: t.id });
  const id = r.ok ? r.created[0] : undefined;
  if (id) openTemplateEditor(s, id);
}

export function TemplateMenu(p: {
  s: Session;
  t: CustomTemplate;
  close: () => void;
  prefix: string;
  /** Mimo editor: první volba šablonu otevře. */
  edit?: () => void;
}) {
  const { s, t, prefix } = p;
  const go = (f: () => void) => () => {
    p.close();
    f();
  };
  const used = templateUses(s.model, t.id).types.length > 0;
  return (
    <>
      {p.edit && (
        <MenuItem icon="pen" label="Upravit šablonu" testid={`${prefix}-edit`} onClick={go(p.edit)} />
      )}
      <MenuItem
        icon="item"
        label="Vložit kus do půdorysu"
        testid={`${prefix}-place`}
        disabled={!t.parts.length}
        title={t.parts.length ? undefined : 'Šablona zatím nemá žádný díl'}
        onClick={go(() => placeTemplate(s, t))}
      />
      <MenuItem
        icon="copy"
        label="Kopie šablony"
        testid={`${prefix}-copy`}
        onClick={go(() => duplicate(s, t))}
      />
      <MenuItem
        icon="export"
        label="Exportovat šablonu…"
        testid={`${prefix}-export`}
        disabled={!t.parts.length}
        onClick={go(() => void exportTemplate(s, t.id))}
      />
      <MenuSep />
      <MenuItem
        icon="trash"
        label="Smazat šablonu"
        testid={`${prefix}-delete`}
        disabled={used}
        title={used ? 'Šablonu používají kusy v projektu' : undefined}
        onClick={go(() => s.run('itemTemplate.delete', { id: t.id }))}
      />
    </>
  );
}
