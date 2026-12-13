// Panel vlastností okna výkresu (návrh výkresových listů 3.5): výkres (číslo, název, složka, údaje výkresu
// s výchozí hodnotou z informací o projektu) a vybraná kresba (pohled, měřítko, titulek, odebrat).
// Každá změna = jeden příkaz (sheet.update, sheet.setDrawingTitle…) = jeden krok Zpět.
import {
  autoNumber,
  sheetDataValue,
  sheetName,
  sheetNumber,
  SOURCE_KIND_LABEL,
  sourceInfo,
  type Model,
  type Sheet,
  type SheetData,
  type SheetDrawing,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { ScaleSelect } from '../ViewControls.tsx';
import { TitleTemplateRow, TitleRows } from './SheetTitleProps.tsx';
import { SheetBlockRow } from './TitleBlockProps.tsx';
import { flag } from '../../flags.ts';

const DATA_LABELS: readonly [keyof SheetData, string, 'text' | 'date'][] = [
  ['drawnBy', 'Vypracoval', 'text'],
  ['checkedBy', 'Kontroloval', 'text'],
  ['issueDate', 'Datum vydání', 'date'],
  ['revision', 'Změna', 'text'],
  ['status', 'Status', 'text'],
];

function Field(p: {
  label: string;
  value: string;
  hint?: string;
  testid: string;
  type?: 'text' | 'date';
  onSet: (v: string) => void;
}) {
  // Odmítnutý zápis (např. obsazené číslo) model nezmění – pole se vrátí na hodnotu z modelu; úspěch ji přepíše.
  const change = (e: { currentTarget: { value: string } }) => {
    const el = e.currentTarget;
    p.onSet(el.value);
    el.value = p.value;
  };
  const common = { 'data-testid': p.testid, value: p.value, onChange: change };
  return (
    <label class="pi-row">
      <span class="pi-label">{p.label}</span>
      {p.type === 'date' ? (
        <input type="date" title={p.hint ?? ''} {...common} />
      ) : (
        <input type="text" placeholder={p.hint ?? ''} {...common} />
      )}
    </label>
  );
}

/** Razítko výkresu: s přepínačem v3 výběr a Upravit, jinak jen popis. */
function BlockRow(p: { s: Session; sh: Sheet; onEdit: (id: string) => void }) {
  if (flag('v3')) return <SheetBlockRow {...p} />;
  return (
    <p class="muted" title="Vlastní razítko kreslené v programu přijde ve V3">
      Razítko: Razítko CZ (vyplní se z informací o projektu)
    </p>
  );
}

function SheetSection({ s, sh, onEditBlock }: { s: Session; sh: Sheet; onEditBlock: (id: string) => void }) {
  const m = s.model;
  const upd = (patch: Record<string, unknown>) => s.run('sheet.update', { sheetId: sh.id, ...patch });
  return (
    <section class="elev-props-section" data-testid="sheet-props-sheet">
      <h4>Výkres</h4>
      <BlockRow s={s} sh={sh} onEdit={onEditBlock} />
      <Field
        label="Číslo"
        testid="sheet-number"
        value={sh.number ?? ''}
        hint={`${autoNumber(m, sh) || '—'} (auto)`}
        onSet={(v) => upd({ number: v.trim() ? v : null })}
      />
      <Field
        label="Název"
        testid="sheet-name"
        value={sh.name ?? ''}
        hint={sheetName(m, sh)}
        onSet={(name) => upd({ name })}
      />
      <label class="pi-row">
        <span class="pi-label">Nečíslovat</span>
        <input
          type="checkbox"
          data-testid="sheet-unnumbered"
          checked={!!sh.unnumbered}
          onChange={(e) => upd({ unnumbered: e.currentTarget.checked })}
        />
      </label>
      {DATA_LABELS.map(([key, label, type]) => (
        <Field
          key={key}
          label={label}
          type={type}
          testid={`sheet-data-${key}`}
          value={sh.data[key] ?? ''}
          hint={sheetDataValue({ ...m }, { ...sh, data: {} }, key)}
          onSet={(v) => upd({ data: { [key]: v.trim() ? v : null } })}
        />
      ))}
      <TitleTemplateRow s={s} sh={sh} />
    </section>
  );
}

/** Na kterých dalších výkresech je stejný pohled (Rozhodl Code 2: „také na D.1.1.05“). */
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
}

function ScaleRow({ s, d, scale }: { s: Session; d: SheetDrawing; scale: number }) {
  return (
    <label class="pi-row">
      <span class="pi-label">Měřítko</span>
      <ScaleSelect value={scale} onPick={(v) => setScale(s, d, v)} testid="sheet-drawing-scale" />
    </label>
  );
}

/** Ořez kresby: úchopy rámečku na plátně, tady jen nápověda a zrušení (sheet.cropDrawing). */
function CropRow({ s, sheetId, d }: { s: Session; sheetId: string; d: SheetDrawing }) {
  return (
    <>
      <p class="muted">Ořez: táhni hranu nebo roh rámečku vybrané kresby.</p>
      {d.crop && (
        <button
          type="button"
          data-testid="sheet-drawing-uncrop"
          onClick={() => s.run('sheet.cropDrawing', { sheetId, drawingId: d.id, crop: null })}
        >
          Zrušit ořez
        </button>
      )}
    </>
  );
}

function DrawingSection({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  const info = sourceInfo(s.model, d.source);
  const others = alsoOn(s.model, sh, d);
  const title = (patch: Record<string, unknown>) =>
    s.run('sheet.setDrawingTitle', { sheetId: sh.id, drawingId: d.id, ...patch });
  return (
    <section class="elev-props-section" data-testid="sheet-props-drawing">
      <h4>Kresba</h4>
      <p class="muted" data-testid="sheet-drawing-source">
        {SOURCE_KIND_LABEL[d.source.kind]}: {info?.name ?? 'chybí pohled'}
      </p>
      {info && d.source.kind !== 'schedule' && <ScaleRow s={s} d={d} scale={info.scale} />}
      {others.length > 0 && (
        <p class="muted" data-testid="sheet-drawing-also">
          Měřítko patří pohledu – pohled je také na {others.join(', ')}.
        </p>
      )}
      <label class="pi-row">
        <span class="pi-label">Titulek</span>
        <input
          type="checkbox"
          data-testid="sheet-drawing-show-title"
          checked={d.showTitle !== false}
          onChange={(e) => title({ showTitle: e.currentTarget.checked })}
        />
      </label>
      <TitleRows s={s} sh={sh} d={d} />
      <CropRow s={s} sheetId={sh.id} d={d} />
      <button
        type="button"
        data-testid="sheet-drawing-remove"
        onClick={() => s.run('sheet.removeDrawing', { sheetId: sh.id, drawingId: d.id })}
      >
        Odebrat z výkresu
      </button>
    </section>
  );
}

export function SheetProps(p: {
  s: Session;
  sh: Sheet;
  selected: string | null;
  onEditBlock: (id: string) => void;
}) {
  const { s, sh, selected } = p;
  const d = sh.drawings.find((x) => x.id === selected);
  return (
    <aside class="elev-props infobox" data-testid="sheet-props">
      <div class="elev-props-head">{d ? 'Kresba na výkrese' : 'Výkres'}</div>
      {d && <DrawingSection s={s} sh={sh} d={d} />}
      <SheetSection s={s} sh={sh} onEditBlock={p.onEditBlock} />
    </aside>
  );
}
