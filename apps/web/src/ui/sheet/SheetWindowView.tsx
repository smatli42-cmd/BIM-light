// Výkres v pracovním okně (návrh výkresových listů 3.5): záhlaví se záložkami, výběrem výkresu, formátem
// a razítkem, pod ním papír s kresbami a vpravo panel vlastností (výkres, vybraná kresba).
import { CanvasOverlays } from '../Overlays.tsx';
import { CUSTOM_FORMAT, formatDef, SHEET_FORMATS, sheetName, sheetNumber, type Sheet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';
import { activate } from '../../session/windows.ts';
import { flag } from '../../flags.ts';
import { Icon } from '../icons/Icon.tsx';
import { PlanWindowTabs } from '../layout/WindowTabs.tsx';
import { SheetCanvas, type TitleEdit } from './SheetCanvas.tsx';
import { TitleEditor } from './SheetTitleProps.tsx';
import { SheetProps } from './SheetProps.tsx';
import { SheetTools } from './SheetTools.tsx';
import { TitleBlockEditor } from './TitleBlockEditor.tsx';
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
      {flag('v3') && (
        <button
          type="button"
          data-testid={`sheet-fit-format${suffix}`}
          title="Nejmenší formát, do kterého se vejdou kresby, texty a razítko (poloha u razítka zůstane)"
          onClick={() => s.run('sheet.fitFormat', { sheetId: sh.id })}
        >
          Nejmenší
        </button>
      )}
    </span>
  );
}

export function SheetWindowView(p: { s: Session; index: number; sh: Sheet; cls: string }) {
  const { s, index, sh } = p;
  const suffix = index === s.active ? '' : '-passive';
  const [selected, setSelected] = useState<string | null>(null);
  const [edit, setEdit] = useState<TitleEdit | null>(null);
  const [block, setBlock] = useState<string | null>(null);
  const editing = block && s.model.titleBlocks[block] ? block : null;
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <div class="window-head" onMouseDown={() => activate(s, index)}>
        <PlanWindowTabs s={s} index={index} />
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
        <FormatSelect s={s} sh={sh} suffix={suffix} />
      </div>
      {editing ? (
        <>
          <TitleBlockEditor s={s} blockId={editing} sheet={sh} done={() => setBlock(null)} />
          {index === s.active && <CanvasOverlays session={s} />}
        </>
      ) : (
        <div class="elev-body">
          <main class="workspace">
            {flag('v3') && !suffix && <SheetTools s={s} />}
            <span class="view-label" data-testid={`sheet-label${suffix}`}>
              Výkres · {label(s, sh)}
            </span>
            <SheetCanvas s={s} sheetId={sh.id} index={index} onSelect={setSelected} onEditTitle={setEdit} />
            {edit && <TitleEditor s={s} sh={sh} edit={edit} done={() => setEdit(null)} />}
            {index === s.active && <CanvasOverlays session={s} />}
          </main>
          {!suffix && <SheetProps s={s} sh={sh} selected={selected} onEditBlock={setBlock} />}
        </div>
      )}
    </section>
  );
}
