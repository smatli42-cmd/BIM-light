// Dlaždice Materiály: klik rozbalí vlastnosti (MaterialDetail), materiál s výchozím povrchem jde táhnout na plochu
// ve 3D. Stejné příkazy jako dnešní panel Materiály.
import { openMaterials } from '../../../session/material-pick.ts';
import { setSidePanel } from '../../../session/side-panel.ts';
import { Button } from '../../kit/Button.tsx';
import { endAppearanceDrag, startAppearanceDrag } from '../../materials/appearance-drag.ts';
import { MaterialDetail } from '../../materials/MaterialDetail.tsx';
import { MaterialSwatch } from '../../materials/MaterialSwatch.tsx';
import { createMaterial } from '../../materials/new-material.ts';
import { found } from '../../type-editor/shell/keys.ts';
import type { LibCtx, LibKind } from './types.ts';

function add({ s, open, setOpen }: LibCtx) {
  const id = createMaterial(s, (open && s.model.materials[open]?.category) || 'Ostatní');
  if (!id) return;
  setSidePanel(s, { query: '' });
  setOpen(id);
}

export const MATERIALS_KIND: LibKind = {
  id: 'materials',
  name: 'Materiály',
  icon: 'materials',
  testid: 'tab-materials',
  rows: ({ s, setOpen }, query) =>
    Object.values(s.model.materials)
      .filter((m) => found(`${m.name} ${m.category}`, query))
      .map((m) => {
        const look = m.appearanceId;
        return {
          id: m.id,
          testid: 'material-row',
          name: m.name,
          note: m.category,
          title: look ? `${m.name}: přetáhněte na plochu ve 3D (výchozí povrch materiálu)` : m.name,
          swatch: () => <MaterialSwatch model={s.model} m={m} size={48} />,
          detail: () => <MaterialDetail s={s} m={m} onDuplicated={setOpen} onDeleted={() => setOpen(null)} />,
          ...(look && {
            onDragStart: (e: DragEvent) => startAppearanceDrag(e, look),
            onDragEnd: endAppearanceDrag,
          }),
        };
      }),
  foot: (c) => (
    <>
      <Button testid="material-new" onClick={() => add(c)}>
        Nový materiál
      </Button>
      <Button
        testid="material-open-tab"
        onClick={() => openMaterials(c.s, c.open && c.s.model.materials[c.open] ? c.open : null)}
      >
        Editor materiálů…
      </Button>
    </>
  ),
};
