// Výkres v pracovním okně (návrh výkresových listů 3.5): záhlaví se záložkami, výběrem výkresu, formátem
// a razítkem, pod ním papír s kresbami a vpravo panel vlastností (výkres, vybraná kresba). Revize rozhraní R5
// (přepínač rozhrani-infobox): bez záhlaví, formát i vlastnosti jsou v info boxu vlevo, papír má celou šířku.
import { CanvasOverlays } from '../Overlays.tsx';
import { CUSTOM_FORMAT, formatDef, SHEET_FORMATS, sheetName, sheetNumber, type Sheet } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';
import { activate } from '../../session/windows.ts';
import { Icon } from '../icons/Icon.tsx';
import { SheetCanvas, type TitleEdit } from './SheetCanvas.tsx';
import { TitleEditor } from './SheetTitleProps.tsx';
import { SheetProps } from './SheetProps.tsx';
import { SheetTools } from './SheetTools.tsx';
import { TitleBlockEditor } from './TitleBlockEditor.tsx';
import { blockOn, closeBlock, editBlock, leaveSheet, noteDrawing, selectedDrawing } from './sheet-ui.ts';
import '../../styles/elevation-tools.css';

const label = (s: Session, x: Sheet) => {
  const n = sheetNumber(s.model, x);
  return n ? `${n} · ${sheetName(s.model, x)}` : sheetName(s.model, x);
};

function FormatSelect({ s, sh, suffix }: { s: Session; sh: Sheet; suffix: string }) {
  const f = sh.format;
  const set = (key: string, landscape: boolean) =>
    s.run('sheet.update', { sheetId: sh.id, format: { key, landscape } });
  const fixed = !!formatDef(f.key)?.landscapeOnly;
  return (
    <span class="window-tab">
      <select
        data-testid={`sheet-format${suffix}`}
        title="Formát listu"
        value={f.key}
        onChange={(e) => set(e.currentTarget.value, f.landscape)}
      >
        {SHEET_FORMATS.map((x) => (
          <option key={x.key} value={x.key}>
            {x.label}
          </option>
        ))}
        {f.key === CUSTOM_FORMAT && <option value={CUSTOM_FORMAT}>vlastní</option>}
      </select>
      <label class="muted" title="Naležato (skládané A4×n jsou vždy naležato)">
        <input
          type="checkbox"
          data-testid={`sheet-landscape${suffix}`}
          disabled={fixed}
          checked={f.landscape || fixed}
          onChange={(e) => set(f.key, e.currentTarget.checked)}
        />
        naležato
      </label>
      <button
        type="button"
        data-testid={`sheet-fit-format${suffix}`}
        title="Nejmenší formát, do kterého se vejdou kresby, texty a razítko (poloha u razítka zůstane)"
        onClick={() => s.run('sheet.fitFormat', { sheetId: sh.id })}
      >
        Nejmenší
      </button>
    </span>
  );
}

/** Záhlaví okna výkresu: výběr výkresu a (bez R5) formát. */
function SheetHead({ s, index, sh, suffix }: { s: Session; index: number; sh: Sheet; suffix: string }) {
  return (
    <div class="window-head" onMouseDown={() => activate(s, index)}>
      <span class="window-tab">
        <Icon name="sheet" size={16} />
        <select
          data-testid={`sheet-select${suffix}`}
          value={sh.id}
          onChange={(e) => openSheet(s, e.currentTarget.value)}
        >
          {Object.values(s.model.sheets).map((x) => (
            <option key={x.id} value={x.id}>
              {label(s, x)}
            </option>
          ))}
        </select>
      </span>
      <span class="spacer" />
      {!flag('rozhrani-infobox') && <FormatSelect s={s} sh={sh} suffix={suffix} />}
    </div>
  );
}

/** Papír s kresbami a (bez R5) panel vlastností vpravo. */
function SheetBody({ s, index, sh, suffix }: { s: Session; index: number; sh: Sheet; suffix: string }) {
  const [edit, setEdit] = useState<TitleEdit | null>(null);
  return (
    <div class="elev-body">
      <main class="workspace">
        {/* R3: nástroje výkresu jsou v paletě C, úpravy v Upravit 2D ▾ – papír zůstane volný. */}
        {!suffix && !flag('rozhrani-paleta') && <SheetTools s={s} />}
        <span class="view-label" data-testid={`sheet-label${suffix}`}>
          Výkres · {label(s, sh)}
        </span>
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
      {!suffix && !flag('rozhrani-infobox') && (
        <SheetProps
          s={s}
          sh={sh}
          selected={selectedDrawing(s, sh.id)}
          onEditBlock={(id) => editBlock(s, sh.id, id)}
        />
      )}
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
      {!flag('rozhrani-infobox') && <SheetHead s={s} index={index} sh={sh} suffix={suffix} />}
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
