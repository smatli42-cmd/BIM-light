// Výkres v pracovním okně (návrh výkresových listů 3.5). Revize rozhraní R5: okno bez záhlaví, formát
// i vlastnosti (výkres, vybraná kresba, razítko) jsou v info boxu vlevo, papír má celou šířku.
import { CanvasOverlays } from '../Overlays.tsx';
import { sheetName, sheetNumber, type Sheet } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { SheetCanvas, type TitleEdit } from './SheetCanvas.tsx';
import { TitleEditor } from './SheetTitleProps.tsx';
import { flag } from '../../flags.ts';
import { OverflowNotice } from './OverflowNotice.tsx';
import { TitleBlockEditor } from './TitleBlockEditor.tsx';
import { blockOn, closeBlock, leaveSheet, noteDrawing } from './sheet-ui.ts';
import '../../styles/elevation-tools.css';

const label = (s: Session, x: Sheet) => {
  const n = sheetNumber(s.model, x);
  return n ? `${n} · ${sheetName(s.model, x)}` : sheetName(s.model, x);
};

/** Papír s kresbami; vlastnosti výkresu ukáže info box vlevo (R5). */
function SheetBody({ s, index, sh, suffix }: { s: Session; index: number; sh: Sheet; suffix: string }) {
  const [edit, setEdit] = useState<TitleEdit | null>(null);
  return (
    <div class="elev-body">
      <main class="workspace">
        {/* R3: nástroje výkresu jsou v paletě C, úpravy v Upravit 2D ▾ – papír zůstane volný. */}
        <span class="view-label" data-testid={`sheet-label${suffix}`}>
          Výkres · {label(s, sh)}
        </span>
        {flag('posun-do-ramecku') && <OverflowNotice s={s} sh={sh} />}
        <SheetCanvas
          s={s}
          sheetId={sh.id}
          index={index}
          onSelect={(id) => noteDrawing(s, sh.id, id)}
          onEditTitle={setEdit}
        />
        {edit && <TitleEditor s={s} sh={sh} edit={edit} done={() => setEdit(null)} />}
        {index === s.active && <CanvasOverlays session={s} surface={`sheet:${sh.id}`} />}
      </main>
    </div>
  );
}

export function SheetWindowView(p: { s: Session; index: number; sh: Sheet; cls: string }) {
  const { s, index, sh } = p;
  const suffix = index === s.active ? '' : '-passive';
  const editing = blockOn(s, sh.id, index);
  useEffect(() => () => leaveSheet(s, sh.id, index), [s, sh.id, index]);
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      {/* R5: okno výkresu nemá záhlaví (maketa); výkres se volí záložkou nebo v Obsahu. */}
      {editing ? (
        <>
          <TitleBlockEditor s={s} blockId={editing} sheet={sh} done={() => closeBlock(s)} />
          {index === s.active && <CanvasOverlays session={s} />}
        </>
      ) : (
        <SheetBody s={s} index={index} sh={sh} suffix={suffix} />
      )}
    </section>
  );
}
