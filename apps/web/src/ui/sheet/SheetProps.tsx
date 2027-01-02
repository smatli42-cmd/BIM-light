// Části vlastností výkresu pro info box (revize rozhraní R5): popisky údajů výkresu, pole s výchozí
// hodnotou z informací o projektu a řádky vybrané kresby (pohled, měřítko, titulek, odebrat).
// Každá změna = jeden příkaz (sheet.update, sheet.setDrawingTitle…) = jeden krok Zpět.
import {
  SHEET_TURNS,
  sheetName,
  sheetNumber,
  SOURCE_KIND_LABEL,
  sourceInfo,
  titleHidden,
  type Model,
  type Sheet,
  type SheetData,
  type SheetDrawing,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { ScaleSelect } from '../ViewControls.tsx';
import { TransferRow } from './TransferRow.tsx';
import { TitleRows } from './SheetTitleProps.tsx';
import { Button } from '../kit/Button.tsx';
import { ScheduleRows } from './ScheduleRows.tsx';
import { View3DRows } from './View3DRows.tsx';
import { Input } from '../kit/Input.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { turnDrawing } from './turn-drawing.ts';

export const DATA_LABELS: readonly [keyof SheetData, string, 'text' | 'date'][] = [
  ['drawnBy', 'Vypracoval', 'text'],
  ['checkedBy', 'Kontroloval', 'text'],
  ['issueDate', 'Datum', 'date'], // datum vydání; krátce jako v razítku, ať se vejde do sloupce popisků (92 px)
  ['revision', 'Změna', 'text'],
  ['status', 'Status', 'text'],
];

export function Field(p: {
  label: string;
  value: string;
  hint?: string;
  testid: string;
  type?: 'text' | 'date';
  onSet: (v: string) => void;
}) {
  return (
    <label class="pi-row">
      <span class="pi-label">{p.label}</span>
      <Input
        type={p.type ?? 'text'}
        data-testid={p.testid}
        value={p.value}
        {...(p.type === 'date' ? { title: p.hint ?? '' } : { placeholder: p.hint ?? '' })}
        onChange={(e) => p.onSet(e.currentTarget.value)}
      />
    </label>
  );
}

function alsoOn(m: Model, sh: Sheet, d: SheetDrawing): string[] {
  return Object.values(m.sheets)
    .filter(
      (x) =>
        x.id !== sh.id &&
        x.drawings.some((y) => y.source.kind === d.source.kind && y.source.id === d.source.id),
    )
    .map((x) => sheetNumber(m, x) || sheetName(m, x));
}

function setScale(s: Session, d: SheetDrawing, scale: number) {
  const { kind, id } = d.source;
  if (kind === 'view') s.run('view.setScale', { viewId: id, scale });
  else if (kind === 'section') s.run('section.update', { sectionId: id, scale });
  else if (kind === 'roomElevation') s.run('roomElevation.update', { roomElevationId: id, scale });
  else if (kind === 'view3d') s.run('view3d.setScale', { viewId: id, scale });
}

function ScaleRow({ s, d, scale }: { s: Session; d: SheetDrawing; scale: number }) {
  return (
    <label class="pi-row">
      <span class="pi-label">Měřítko</span>
      <ScaleSelect value={scale} onPick={(v) => setScale(s, d, v)} testid="sheet-drawing-scale" />
    </label>
  );
}

/** Otočení kresby na listu (sheet.rotateDrawing); výkaz a legenda se neotáčejí. */
function TurnRow({ s, sheetId, d }: { s: Session; sheetId: string; d: SheetDrawing }) {
  return (
    <div class="pi-row">
      <span class="pi-label">Otočení</span>
      <select
        data-testid="sheet-drawing-turn"
        value={String(d.rotation ?? 0)}
        onChange={(e) =>
          s.run('sheet.rotateDrawing', { sheetId, drawingId: d.id, rotation: Number(e.currentTarget.value) })
        }
      >
        {SHEET_TURNS.map((t) => (
          <option key={t} value={String(t)}>
            {t}°
          </option>
        ))}
      </select>
      <span style={{ display: 'flex', gridColumn: 2 }}>
        <IconButton
          icon="rotate-left"
          label="Otočit o 90° doleva"
          shortcut="R"
          testid="sheet-drawing-turn-left"
          onClick={() => turnDrawing(s, sheetId, d.id, 90)}
        />
        <IconButton
          icon="rotate"
          label="Otočit o 90° doprava"
          testid="sheet-drawing-turn-right"
          onClick={() => turnDrawing(s, sheetId, d.id, 270)}
        />
      </span>
    </div>
  );
}

/** Ořez kresby: úchopy rámečku na plátně, tady jen nápověda a zrušení (sheet.cropDrawing). */
function CropRow({ s, sheetId, d }: { s: Session; sheetId: string; d: SheetDrawing }) {
  return (
    <>
      <p class="muted">Ořez: táhni hranu nebo roh rámečku vybrané kresby.</p>
      {d.crop && (
        <Button
          testid="sheet-drawing-uncrop"
          onClick={() => s.run('sheet.cropDrawing', { sheetId, drawingId: d.id, crop: null })}
        >
          Zrušit ořez
        </Button>
      )}
    </>
  );
}

/** Řádky vybrané kresby (panel okna výkresu i info box R5). */
export function DrawingRows({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  const info = sourceInfo(s.model, d.source);
  const others = alsoOn(s.model, sh, d);
  const title = (patch: Record<string, unknown>) =>
    s.run('sheet.setDrawingTitle', { sheetId: sh.id, drawingId: d.id, ...patch });
  return (
    <>
      <p class="muted" data-testid="sheet-drawing-source">
        {SOURCE_KIND_LABEL[d.source.kind]}: {info?.name ?? 'chybí pohled'}
      </p>
      {info && info.scaleText === undefined && <ScaleRow s={s} d={d} scale={info.scale} />}
      {info && d.source.kind !== 'schedule' && <TurnRow s={s} sheetId={sh.id} d={d} />}
      {d.source.kind === 'view3d' && <View3DRows s={s} source={d.source} />}
      {d.source.kind === 'schedule' && <ScheduleRows s={s} sh={sh} d={d} />}
      {others.length > 0 && (
        <p class="muted" data-testid="sheet-drawing-also">
          Velikost patří pohledu – pohled je také na {others.join(', ')}.
        </p>
      )}
      <label class="pi-row">
        <span class="pi-label">Titulek</span>
        <input
          type="checkbox"
          data-testid="sheet-drawing-show-title"
          checked={!titleHidden(s.model, d)}
          onChange={(e) => title({ showTitle: e.currentTarget.checked })}
        />
      </label>
      <TitleRows s={s} sh={sh} d={d} />
      <CropRow s={s} sheetId={sh.id} d={d} />
      <TransferRow s={s} sh={sh} d={d} />
      <Button
        kind="danger"
        testid="sheet-drawing-remove"
        onClick={() => s.run('sheet.removeDrawing', { sheetId: sh.id, drawingId: d.id })}
      >
        Odebrat z výkresu
      </Button>
    </>
  );
}
