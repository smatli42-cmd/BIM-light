// Řádky vybrané kresby 3D pohledu (3D pohled na výkrese, body 3 a 5): u perspektivy šířka na papíře místo měřítka,
// co z režimu pohledu výkres nekreslí a že se kresba právě počítá.
import {
  calcNumber,
  notOnSheet,
  paperWidthOf,
  sourceFailed,
  sourcePending,
  type SheetSource,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { open3DView } from '../../view3d/state.ts';
import { Field } from './SheetProps.tsx';

export function View3DRows({ s, source }: { s: Session; source: SheetSource }) {
  const v = s.model.views3d[source.id];
  if (!v) return null;
  const setWidth = (text: string) => {
    const paperWidth = calcNumber(text);
    if (paperWidth > 0) s.run('view3d.setScale', { viewId: v.id, paperWidth });
  };
  return (
    <>
      {v.projection === 'perspective' && (
        <Field
          label="Šířka mm"
          hint="Perspektiva nemá měřítko, zadává se šířka obrazu na papíře"
          testid="sheet-drawing-width"
          value={String(Math.round(paperWidthOf(v) * 10) / 10)}
          onSet={setWidth}
        />
      )}
      {notOnSheet(s.model, v).map((note) => (
        <p key={note} class="muted" data-testid="sheet-drawing-mode">
          {note}
        </p>
      ))}
      {sourcePending(s.model, source) && (
        <p class="muted" data-testid="sheet-drawing-pending">
          Kresba se počítá…
        </p>
      )}
      {sourceFailed(s.model, source) && (
        <p class="muted" data-testid="sheet-drawing-failed">
          Kresbu se nepodařilo spočítat, výkres ukazuje poslední povedenou.
        </p>
      )}
      <Button testid="sheet-drawing-open-3d" onClick={() => open3DView(s, v.id)}>
        Otevřít 3D pohled
      </Button>
    </>
  );
}
