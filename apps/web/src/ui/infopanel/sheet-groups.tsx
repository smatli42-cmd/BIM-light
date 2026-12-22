// Skupiny info boxu výkresu (revize rozhraní R5, maketa var. A): Razítko (výběr, údaje výkresu, Upravit
// razítko), Kresby na výkrese (řádek = kresba, klik ji vybere na papíře) a Vybraná kresba. Stejné příkazy
// a testid jako dosavadní panel vlastností výkresu (sheet.update, titleBlock.duplicate, sheet.setDrawingTitle…).
import {
  autoNumber,
  sheetDataValue,
  sheetName,
  sourceInfo,
  titleBlockChoices,
  titleBlockName,
  type Sheet,
  type SheetDrawing,
  type SheetSourceKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { IconName } from '../icons/paths.ts';
import { Button } from '../kit/Button.tsx';
import { NewBlockButton } from '../sheet/BlockV3b.tsx';
import { DATA_LABELS, DrawingRows, Field } from '../sheet/SheetProps.tsx';
import { TitleTemplateRow } from '../sheet/SheetTitleProps.tsx';
import { editSheetBlock } from '../sheet/TitleBlockProps.tsx';
import { editBlock, pickDrawing, selectedDrawing } from '../sheet/sheet-ui.ts';
import { Group, Link, Row } from './parts.tsx';

const KIND_ICON: Readonly<Record<SheetSourceKind, IconName>> = {
  view: 'plan',
  section: 'section',
  roomElevation: 'elevation',
  schedule: 'table',
  view3d: 'cube',
};

/** 1 kresba, 2–4 kresby, 0 / 5+ kreseb. */
export function drawingsSummary(n: number): string {
  if (n === 1) return '1 kresba';
  return n >= 2 && n <= 4 ? `${n} kresby` : `${n} kreseb`;
}

function BlockPick({ s, sh }: { s: Session; sh: Sheet }) {
  return (
    <Row label="Razítko">
      <select
        data-testid="sheet-title-block"
        value={sh.titleBlockId}
        onChange={(e) => s.run('sheet.update', { sheetId: sh.id, titleBlockId: e.currentTarget.value })}
      >
        {titleBlockChoices(s.model).map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </Row>
  );
}

/** Údaje výkresu pro razítko: číslo, název a pole (Vypracoval, Kontroloval, Datum, Změna, Status). */
function BlockFields({ s, sh }: { s: Session; sh: Sheet }) {
  const m = s.model;
  const upd = (patch: Record<string, unknown>) => s.run('sheet.update', { sheetId: sh.id, ...patch });
  return (
    <>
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
    </>
  );
}

export function BlockGroup({ s, sh }: { s: Session; sh: Sheet }) {
  const m = s.model;
  const upd = (patch: Record<string, unknown>) => s.run('sheet.update', { sheetId: sh.id, ...patch });
  const rev = sheetDataValue(m, sh, 'revision');
  const sum = `${titleBlockName(m, sh.titleBlockId)}${rev ? `, změna ${rev}` : ''}`;
  const onEdit = (id: string) => editBlock(s, sh.id, id);
  return (
    <Group s={s} k="raz" icon="project-info" title="Razítko" sum={sum}>
      <BlockPick s={s} sh={sh} />
      <BlockFields s={s} sh={sh} />
      <Row label="Nečíslovat">
        <input
          type="checkbox"
          data-testid="sheet-unnumbered"
          checked={!!sh.unnumbered}
          onChange={(e) => upd({ unnumbered: e.currentTarget.checked })}
        />
      </Row>
      <Button
        testid="sheet-title-block-edit"
        title="Vestavěné razítko se nejdřív zkopíruje do vlastního razítka projektu"
        onClick={() => editSheetBlock(s, sh, onEdit)}
      >
        Upravit razítko
      </Button>
      <NewBlockButton s={s} sh={sh} onEdit={onEdit} />
    </Group>
  );
}

function drawingLabel(s: Session, d: SheetDrawing): string {
  const info = sourceInfo(s.model, d.source);
  if (!info) return 'chybí pohled';
  return d.source.kind === 'schedule' ? info.name : `${info.name} · 1:${info.scale}`;
}

export function DrawingsGroup({ s, sh }: { s: Session; sh: Sheet }) {
  const sel = selectedDrawing(s, sh.id);
  return (
    <Group s={s} k="kre" icon="plan" title="Kresby na výkrese" sum={drawingsSummary(sh.drawings.length)}>
      {sh.drawings.map((d) => (
        <Link
          key={d.id}
          icon={KIND_ICON[d.source.kind]}
          testid="sheet-drawing-row"
          current={d.id === sel}
          onClick={() => pickDrawing(s, sh.id, d.id)}
        >
          {drawingLabel(s, d)}
        </Link>
      ))}
      {sh.drawings.length === 0 && <p class="ib5-cap">Pohled přidáš tažením z Obsahu na papír.</p>}
      <TitleTemplateRow s={s} sh={sh} />
    </Group>
  );
}

export function DrawingGroup({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  return (
    <Group s={s} k="kresba" icon={KIND_ICON[d.source.kind]} title="Vybraná kresba" sum={drawingLabel(s, d)}>
      <div data-testid="sheet-props-drawing" class="ib5-sub">
        <DrawingRows s={s} sh={sh} d={d} />
      </div>
    </Group>
  );
}
