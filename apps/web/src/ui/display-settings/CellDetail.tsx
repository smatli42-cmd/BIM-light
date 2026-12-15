// Detail vybrané buňky okna Nastavení zobrazení (návrh nastavení zobrazení 4): vidět, pero, typ čáry, barva,
// volby položky, řádek „proč“ (patro a zdroj, základ 11) a Obnovit výchozí. Pole se řídí popisem položky
// v katalogu – položka bez čáry má jen viditelnost a volby. Režim Jednoduché ukáže jen viditelnost a volby;
// sloupec podrobnosti (tovární hodnoty) je jen ke čtení.
import { flag } from '../../flags.ts';
import { LineTypePicker } from '../line-pick/LinePickers.tsx';
import { LINE_TYPES, PEN_REFS, lineTypeDef, penRefName, type PenRef, type Reason } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';
import { resetRowInStyles, setCell, type CellPatch } from './actions.ts';
import { ColorField, OptionFields } from './ItemFields.tsx';
import { displayUi } from './state.ts';
import type { Cell, Column, Row } from './table-model.ts';

const isRef = (p: number | string): p is PenRef => (PEN_REFS as readonly string[]).includes(String(p));

/** Pero slovy: číslo, nebo pero prvku (řezu / pohledu / vrstev). */
export const penText = (p: number | PenRef): string => (isRef(p) ? penRefName(p) : `pero ${p}`);
export const lineTypeText = (t: string): string => (t === 'element' ? 'typ čáry prvku' : lineTypeDef(t).name);

function Why({ label, r }: { label: string; r: Reason | undefined }) {
  if (!r) return null;
  return (
    <div class="ds-why-row">
      <dt>{label}</dt>
      <dd>
        patro {r.level} ({r.levelName}): {r.source}
      </dd>
    </div>
  );
}

interface Props {
  s: Session;
  row: Row;
  column: Column;
  cell: Cell;
}

function PenField({ s, row, column, cell }: Props) {
  const meaning = row.kind === 'meaning';
  const pens = s.model.display.penTable.pens.map((p) => p.pen);
  const set = (v: string) => {
    const pen = v === '' ? null : isRef(v) ? v : Number(v);
    setCell(s, column, row, { pen } satisfies CellPatch);
  };
  return (
    <label class="dim-row">
      Pero
      <select
        data-testid="ds-pen"
        disabled={!column.editable}
        value={String(meaning ? cell.pen : (cell.stored.pen ?? ''))}
        onChange={(e) => set(e.currentTarget.value)}
      >
        {!meaning && <option value="">výchozí ({penText(cell.pen)})</option>}
        {meaning && PEN_REFS.map((r) => <option value={r}>{penRefName(r)}</option>)}
        {pens.map((p) => (
          <option value={String(p)}>pero {p}</option>
        ))}
      </select>
    </label>
  );
}

function LineTypeField({ s, row, column, cell }: Props) {
  const meaning = row.kind === 'meaning';
  if (flag('ed2b'))
    return (
      <div class="dim-row">
        Typ čáry
        <LineTypePicker<string>
          value={meaning ? cell.lineType : (cell.stored.lineType ?? null)}
          testid="ds-line-type"
          nullLabel={meaning ? null : `výchozí (${lineTypeText(cell.lineType)})`}
          extra={meaning ? [{ value: 'element', label: 'typ čáry prvku' }] : []}
          disabled={!column.editable}
          on={(t) => setCell(s, column, row, { lineType: t })}
        />
      </div>
    );
  return (
    <label class="dim-row">
      Typ čáry
      <select
        data-testid="ds-line-type"
        disabled={!column.editable}
        value={meaning ? cell.lineType : (cell.stored.lineType ?? '')}
        onChange={(e) => setCell(s, column, row, { lineType: e.currentTarget.value || null })}
      >
        {!meaning && <option value="">výchozí ({lineTypeText(cell.lineType)})</option>}
        {meaning && <option value="element">typ čáry prvku</option>}
        {LINE_TYPES.map((t) => (
          <option value={t}>{lineTypeDef(t).name}</option>
        ))}
      </select>
    </label>
  );
}

function LineFields(p: Props) {
  const { row, cell } = p;
  return (
    <>
      <PenField {...p} />
      <LineTypeField {...p} />
      {cell.lineType !== 'element' && !flag('ed2b') && (
        <LineTypeSwatch lineType={cell.lineType} width={160} />
      )}
      {row.kind === 'item' && <ColorField {...p} />}
    </>
  );
}

function Resets({ s, row, column, cell }: Props) {
  if (!column.editable) return <p class="muted">Tovární hodnoty se zatím jen čtou; upravuje se styl.</p>;
  return (
    <div class="ds-resets">
      <button
        data-testid="ds-reset-cell"
        disabled={!cell.modified}
        title="Smaže úpravu v tomto sloupci; platí výchozí hodnota"
        onClick={() => setCell(s, column, row, null)}
      >
        Obnovit výchozí
      </button>
      {column.target.kind === 'style' && row.kind === 'item' && (
        <button
          data-testid="ds-reset-row"
          title="Smaže úpravy této položky ve všech stylech (jeden krok Zpět)"
          onClick={() => resetRowInStyles(s, row)}
        >
          Obnovit ve všech stylech
        </button>
      )}
    </div>
  );
}

export function CellDetail(p: Props) {
  const { s, row, column, cell } = p;
  const full = displayUi(s).look === 'full' || row.kind === 'meaning';
  const line = full && cell.hasLine;
  return (
    <div class="ds-detail" data-testid="ds-detail">
      <strong>
        {row.label} · {column.name}
      </strong>
      <p class="muted">{row.description}</p>
      {row.kind === 'item' && (
        <label class="dim-row">
          <input
            type="checkbox"
            data-testid="ds-visible"
            disabled={!column.editable}
            checked={cell.visible}
            onChange={(e) => setCell(s, column, row, { visible: e.currentTarget.checked })}
          />
          Kreslit
        </label>
      )}
      {line && <LineFields {...p} />}
      {row.kind === 'item' && <OptionFields {...p} />}
      <dl class="ds-why" data-testid="ds-why">
        {row.kind === 'item' && <Why label="vidět" r={cell.why.visible} />}
        {line && <Why label="pero" r={cell.why.pen} />}
        {line && <Why label="typ čáry" r={cell.why.lineType} />}
        {line && <Why label="barva" r={cell.why.color} />}
        {Object.entries(row.options).map(([name, o]) => (
          <Why key={name} label={o.label} r={cell.why.options?.[name]} />
        ))}
      </dl>
      <Resets {...p} />
    </div>
  );
}
