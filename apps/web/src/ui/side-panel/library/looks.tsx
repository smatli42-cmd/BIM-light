// Dlaždice Povrchy: skupiny povrchů, klik vybere, tažení nanese povrch na plochu ve 3D (jako dnešní panel Povrchy).
// Úpravy povrchu jen v Editoru typů.
import {
  allAppearances,
  appearanceTree,
  findAppearance,
  searchAppearances,
  uniqueName,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { Button } from '../../kit/Button.tsx';
import { endAppearanceDrag, startAppearanceDrag } from '../../materials/appearance-drag.ts';
import { appearanceLook, lookThumb } from '../../surface-picture/index.ts';
import { APPEARANCES_TAB } from '../../type-editor/appearance-tab.ts';
import { NEW_LOOKS } from '../../type-editor/surface-types/new-look.ts';
import { openTypeEditor } from '../../type-editor/TypeEditorDialog.tsx';
import type { LibKind } from './types.ts';
import { svgHtml } from '../../kit/svg-html.ts';

/** Nový povrch (jen barva) a rovnou jeho úprava v Editoru typů. */
function create(s: Session) {
  const t = NEW_LOOKS[0];
  if (!t) return;
  const names = allAppearances(s.model.display).map((a) => a.name);
  const r = s.run('appearance.create', { name: uniqueName(names, t.name), ...t.params });
  if (r.ok && r.created[0]) openTypeEditor(s, r.created[0]);
}

export const LOOKS_KIND: LibKind = {
  id: 'appearances',
  name: 'Povrchy',
  icon: 'surface-pattern',
  testid: 'tab-appearances',
  hint: 'Přetáhněte povrch na plochu ve 3D. Se Shiftem přetře všechny plochy prvku se stejným povrchem.',
  rows: ({ s, open, setOpen }, query) =>
    appearanceTree(searchAppearances(s.model.display, query)).flatMap((b) =>
      b.leaves.flatMap((l) =>
        l.items.map((a) => ({
          id: a.id,
          testid: `appearance-${a.id}`,
          name: a.name,
          group: b.label,
          ...(b.leaves.length > 1 && { sub: l.label }),
          title: `${a.name}: přetáhněte na plochu ve 3D`,
          swatch: () => (
            <span class="sd-svg" dangerouslySetInnerHTML={svgHtml(lookThumb(appearanceLook(s.model, a)))} />
          ),
          selected: open === a.id,
          onClick: () => setOpen(a.id),
          onDragStart: (e: DragEvent) => startAppearanceDrag(e, a.id),
          onDragEnd: endAppearanceDrag,
        })),
      ),
    ),
  foot: ({ s, open }) => (
    <>
      <Button testid="appearance-new" onClick={() => create(s)}>
        Nový povrch
      </Button>
      <Button
        testid="appearances-edit"
        onClick={() =>
          openTypeEditor(s, open && findAppearance(s.model.display, open) ? open : APPEARANCES_TAB)
        }
      >
        Upravit v Editoru typů
      </Button>
    </>
  ),
};
