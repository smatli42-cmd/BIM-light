// Jeden řádek popisky v sekci Obsah (maketa P1–P3): úchop, rámeček se štítky polí a pevným textem mezi nimi,
// + Pole, kde řádek stojí a ×. Vybraný řádek ukáže pod sebou písmo a podmínku.
import {
  isClosedShape,
  isEmptyValue,
  LABEL_LIMITS,
  labelField,
  labelTextHeight,
  type LabelRow,
  type LabelSubject,
  type LabelType,
  type RowPlace,
} from '@bim-light/core';
import { Icon, IconButton } from '../icons/Icon.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import { ConditionCard } from './ConditionCard.tsx';
import { FieldCard } from './FieldCard.tsx';
import { FieldMenu } from './FieldMenu.tsx';
import { addField, toSlots, withField, withoutField, withText } from './row-edit.ts';
import { conditionText, num, placeName } from './texts.ts';

export interface RowProps {
  type: LabelType;
  row: LabelRow;
  index: number;
  subject: LabelSubject;
  /** Hodnoty pole v projektu (našeptávač podmínky). */
  hints: (field: string) => readonly string[];
  selected: boolean;
  onSelect: () => void;
  on: (row: LabelRow) => void;
  /** null = poslední řádek, smazat nejde. */
  remove: (() => void) | null;
}

/** Pevný text mezi štítky: pole široké podle textu; Enter nebo odchod uloží. */
function FixedText(p: {
  value: string;
  last: boolean;
  empty: boolean;
  testid: string;
  on: (t: string) => void;
}) {
  return (
    <span class={`le-fixed${p.last ? ' last' : ''}`} data-text={p.value}>
      <input
        type="text"
        size={1}
        aria-label="Pevný text"
        placeholder={p.empty ? 'prázdný řádek' : ''}
        data-testid={p.testid}
        value={p.value}
        onInput={(e) => {
          const box = e.currentTarget.parentElement;
          if (box) box.dataset['text'] = e.currentTarget.value;
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onChange={(e) => p.on(e.currentTarget.value)}
      />
    </span>
  );
}

function Chips(p: RowProps) {
  const { texts, fields } = toSlots(p.row);
  const { target } = p.type;
  return (
    <>
      {texts.map((t, i) => {
        const f = fields[i];
        return [
          <FixedText
            key={`t${i}`}
            value={t}
            last={i === fields.length}
            empty={!p.row.parts.length}
            testid={`label-row-${p.index}-text-${i}`}
            on={(text) => p.on(withText(p.row, i, text))}
          />,
          f && (
            <Popover
              key={`f${i}`}
              card
              class={`le-chip${isEmptyValue(p.subject.values[f.field]) ? ' empty' : ''}`}
              testid={`label-row-${p.index}-chip-${i}`}
              title="Text před a za, jednotka, desetinná místa"
              button={
                <>
                  {f.prefix && <i>{f.prefix}</i>}
                  {labelField(target, f.field)?.label ?? f.field}
                  {f.suffix && <i>{f.suffix}</i>}
                </>
              }
            >
              {(close) => (
                <FieldCard
                  target={target}
                  part={f}
                  subject={p.subject}
                  on={(next) => p.on(withField(p.row, i, next))}
                  remove={() => (close(), p.on(withoutField(p.row, i)))}
                />
              )}
            </Popover>
          ),
        ];
      })}
    </>
  );
}

/** Kde řádek stojí: v tvaru, pod ním (a vedle, když tam už stojí). */
function PlaceMenu(p: RowProps) {
  const kind = p.type.shape.kind;
  if (!isClosedShape(kind)) return <span />;
  const now = p.row.place ?? 'in';
  const set = (place: 'in' | RowPlace) => {
    const { place: _old, ...rest } = p.row;
    p.on(place === 'in' ? rest : { ...rest, place });
  };
  const places = ['in', 'below', ...(now === 'beside' ? ['beside'] : [])] as const;
  const upper = (t: string) => t.charAt(0).toLocaleUpperCase('cs') + t.slice(1);
  return (
    <Popover
      class="le-place"
      right
      panelClass="le-narrow"
      testid={`label-row-${p.index}-place`}
      title="Kde řádek stojí"
      button={
        <>
          {placeName(kind, now)} <Chevron />
        </>
      }
    >
      {(close) =>
        places.map((x) => (
          <MenuItem
            key={x}
            label={upper(placeName(kind, x as 'in' | RowPlace))}
            checked={x === now}
            testid={`label-place-${x}`}
            onClick={() => (close(), set(x as 'in' | RowPlace))}
          />
        ))
      }
    </Popover>
  );
}

/** Pod vybraným řádkem: výška a tloušťka písma řádku a podmínka. */
function RowExtra(p: RowProps) {
  const { row, type } = p;
  const heights = [1.8, 2, 2.5, 3, 3.5, 5, 7].filter((h) => h >= LABEL_LIMITS.text.min);
  if (row.height && !heights.includes(row.height)) heights.push(row.height);
  const set = (patch: Partial<Record<'height' | 'bold' | 'when', unknown>>) => {
    const next = Object.entries({ ...row, ...patch }).filter(([, v]) => v !== null && v !== undefined);
    p.on(Object.fromEntries(next) as unknown as LabelRow);
  };
  return (
    <div class="le-extra" data-testid={`label-row-${p.index}-extra`}>
      <span>Písmo řádku</span>
      <select
        data-testid="label-row-height"
        value={row.height ?? ''}
        onChange={(e) => set({ height: Number(e.currentTarget.value) || null })}
      >
        <option value="">podle popisky</option>
        {heights
          .sort((a, b) => a - b)
          .map((h) => (
            <option key={h} value={h}>
              {num(h)} mm{h === labelTextHeight(type) ? ' (jako popiska)' : ''}
            </option>
          ))}
      </select>
      <label class="check">
        <input
          type="checkbox"
          data-testid="label-row-bold"
          checked={row.bold ?? type.text.bold}
          onChange={(e) =>
            set({ bold: e.currentTarget.checked === type.text.bold ? null : e.currentTarget.checked })
          }
        />
        Tučně
      </label>
      <Popover
        card
        class="le-when"
        testid="label-row-when"
        button={row.when ? `Jen když ${conditionText(type.target, row.when)}` : '+ Jen když…'}
      >
        {(close) => (
          <ConditionCard
            target={type.target}
            value={row.when}
            hints={p.hints}
            on={(when) => (close(), set({ when }))}
          />
        )}
      </Popover>
    </div>
  );
}

export function RowLine(
  p: RowProps & { grip: (e: PointerEvent & { currentTarget: HTMLElement }) => void; warn: boolean },
) {
  // Výběr řádku překreslí editor: rozepsaný text jiného řádku se musí zapsat dřív.
  const pick = () => {
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    p.onSelect();
  };
  return (
    <div
      class={`le-row${p.selected ? ' on' : ''}${p.warn ? ' warn' : ''}`}
      data-testid={`label-row-${p.index}`}
      onPointerDown={p.selected ? undefined : pick}
      onFocusIn={p.selected ? undefined : p.onSelect}
    >
      <span
        class="le-grip"
        title="Táhni pro změnu pořadí"
        data-testid={`label-row-${p.index}-grip`}
        onPointerDown={p.grip}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {[4, 8, 12].map((y) => [6, 10].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r={1} />))}
        </svg>
      </span>
      <div class="le-frame" data-testid={`label-row-${p.index}-frame`}>
        <Chips {...p} />
        <Popover
          class="le-add"
          right
          panelClass="le-field-menu"
          testid={`label-row-${p.index}-add`}
          button={
            <>
              + Pole <Chevron />
            </>
          }
        >
          {(close) => (
            <FieldMenu
              target={p.type.target}
              subject={p.subject}
              pick={(key) => (close(), p.on(addField(p.type.target, p.row, key)))}
            />
          )}
        </Popover>
      </div>
      <PlaceMenu {...p} />
      {p.remove ? (
        <IconButton
          icon="close"
          label="Smazat řádek"
          testid={`label-row-${p.index}-remove`}
          onClick={p.remove}
        />
      ) : (
        <span class="le-noremove">
          <Icon name="close" size={16} />
        </span>
      )}
      {p.selected && <RowExtra {...p} />}
    </div>
  );
}
