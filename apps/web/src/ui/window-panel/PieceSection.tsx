// Sekce Tento kus: jen hodnoty vybraných kusů (docs/maketa-editor-typu.md, pravidlo 7). U více kusů platí změna
// pro všechny; hodnota, ve které se liší, se ukáže jako „— různé —“ a sama se nikam nezapíše.
import {
  DEFAULT_INSULATION_OVERLAP,
  ROOF_WINDOW_TEMPLATES,
  typeOfTemplate,
  WINDOW_TEMPLATES,
  type Model,
  type Status,
  type WindowKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { mm } from '../field-picture/drawing.ts';
import { Btn, Pick, Row, Value, type Option } from '../field-picture/parts.tsx';
import { nameIn, REVEAL_WRAP_NAMES } from '../type-editor/window-types/options.ts';
import { sampleType } from '../window-picture/tiles.ts';
import { HandTiles } from './HandTiles.tsx';
import { TypeField, type PanelSection, type TypeOptions } from './parts.tsx';
import { common, handNames, handSide, kindOf, type Piece } from './pieces.ts';

export const STATUS: readonly Option[] = [
  ['new', 'nový'],
  ['existing', 'stávající'],
  ['demolished', 'bourání'],
];
export const statusName = (v: Status | null): string => STATUS.find(([k]) => k === v)?.[1] ?? 'různý stav';

export const ANCHORS: readonly Option[] = [
  ['height', 'drží výšku spodní hrany'],
  ['plan', 'drží polohu ve střeše'],
];

const byMark = (m: Model) =>
  Object.values(m.windowTypes).sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }));

/** Typy druhu v projektu a šablony, ze kterých typ ještě nevznikl. */
export function typeGroups(m: Model, kind: WindowKind | 'roof'): TypeOptions[] {
  const own = byMark(m).filter((t) => kindOf(t) === kind);
  const list = kind === 'roof' ? ROOF_WINDOW_TEMPLATES : WINDOW_TEMPLATES.filter((t) => t.kind === kind);
  return [
    { head: 'Typy v projektu', items: own.map((type) => ({ value: `t:${type.id}`, type })) },
    {
      head: 'Šablony',
      items: list
        .filter((t) => !typeOfTemplate(m, t.key))
        .map((t) => ({ value: `s:${t.key}`, type: sampleType(t.key) })),
    },
  ];
}
/** Volba z nabídky typů jako parametr příkazu. */
export const typeParam = (v: string) =>
  v.startsWith('t:') ? { typeId: v.slice(2) } : { template: v.slice(2) };

function PieceType({ s, list, ids }: { s: Session; list: readonly Piece[]; ids: string[] }) {
  const kind = common(list.map((p) => kindOf(p.type)));
  if (!kind) return <p class="fp-note">Vybraná jsou okna i dveře – typ změníš u každého druhu zvlášť.</p>;
  const type = common(list.map((p) => p.type));
  return (
    <TypeField
      testid="window-type-select"
      value={type && `t:${type.id}`}
      current={type}
      groups={typeGroups(s.model, kind)}
      onPick={(v) =>
        kind === 'roof'
          ? s.run('roofWindow.update', { ...roofIds(ids), ...typeParam(v) })
          : s.run('opening.setFill', { openingIds: ids, ...typeParam(v) })
      }
    />
  );
}

const roofIds = ([id, ...ids]: readonly string[]) => ({ id, ...(ids.length ? { ids } : {}) });

function Overlap({ s, list, ids }: { s: Session; list: readonly Piece[]; ids: string[] }) {
  const own = common(list.map((p) => p.overlap ?? -1));
  const type = common(list.map((p) => p.type.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP));
  const set = (overlap: number | null) => s.run('opening.setInsulationOverlap', { openingIds: ids, overlap });
  const text = type === null ? 'z typu' : `z typu ${mm(type)}`;
  return (
    <Row label="Zateplení přes rám" k="overlap" v="pl">
      <NumField
        testid="window-insulation-overlap"
        value={own === -1 ? (type ?? DEFAULT_INSULATION_OVERLAP) : own}
        onSet={set}
        {...(own === null ? {} : { empty: { text, on: own === -1, onClear: () => set(null) } })}
      />
    </Row>
  );
}

const SIDES = [
  ['exterior', 'Vrstvy v ostění vně'],
  ['interior', 'Vrstvy v ostění uvnitř'],
] as const;
const OWN_WRAPS: readonly Option[] = REVEAL_WRAP_NAMES;

/** Napojení vrstev stěny do ostění jen u těchto kusů (O1); „z typu“ přepis zruší. */
function Wraps({ s, list, ids }: { s: Session; list: readonly Piece[]; ids: string[] }) {
  const run = (p: object) => s.run('opening.setReveal', { openingIds: ids, ...p });
  const own = common(list.map((p) => p.insulationReveal ?? -1));
  const type = common(list.map((p) => p.type.insulationReveal ?? 0));
  return (
    <>
      <Row label="Zateplení v ostění" k="overlap insreveal" v="pl">
        <NumField
          testid="window-insulation-reveal"
          value={own === -1 ? (type ?? 0) : own}
          onSet={(insulation) => run({ insulation })}
          {...(own === null
            ? {}
            : {
                empty: {
                  text: type === null ? 'z typu' : `z typu ${mm(type)}`,
                  on: own === -1,
                  onClear: () => run({ insulation: null }),
                },
              })}
        />
      </Row>
      {SIDES.map(([side, label]) => {
        const now = common(list.map((p) => p.wraps[side] ?? 'type'));
        const ofType = common(list.map((p) => p.type.revealWrap?.[side] ?? 'wall'));
        const name = ofType ? `z typu (${nameIn(REVEAL_WRAP_NAMES, ofType)})` : 'z typu';
        return (
          <Row key={side} label={label}>
            <Pick
              testid={`window-wrap-${side}`}
              value={now ?? ''}
              mixed={now === null}
              options={[['type', name], ...OWN_WRAPS]}
              onPick={(v) => run({ [side]: v })}
            />
          </Row>
        );
      })}
    </>
  );
}

const StatusRow = ({ list, onPick }: { list: readonly Piece[]; onPick: (v: string) => void }) => {
  const now = common(list.map((p) => p.status));
  return (
    <Row label="Stav">
      <Pick testid="window-status" value={now ?? ''} mixed={now === null} options={STATUS} onPick={onPick} />
    </Row>
  );
};

function WallPiece({ s, list, ids }: { s: Session; list: readonly Piece[]; ids: string[] }) {
  const windows = list.every((p) => p.type.kind === 'window');
  const framed = !list.some((p) => p.type.frameless);
  const update = (p: object) => s.run('opening.update', { openingIds: ids, ...p });
  return (
    <>
      <PieceType s={s} list={list} ids={ids} />
      {windows && (
        <Row label="Parapet" k="sill" v="sc">
          <NumField
            testid="window-sill"
            value={common(list.map((p) => p.sill))}
            onSet={(sill) => update({ sill })}
          />
        </Row>
      )}
      <HandTiles s={s} list={list} ids={ids} />
      {framed && <Overlap s={s} list={list} ids={ids} />}
      {framed && <Wraps s={s} list={list} ids={ids} />}
      <StatusRow list={list} onPick={(status) => update({ status })} />
    </>
  );
}

function RoofPiece({ s, list, ids }: { s: Session; list: readonly Piece[]; ids: string[] }) {
  const roofs = list.flatMap((p) => (p.roof ? [p.roof] : []));
  const update = (p: object) => s.run('roofWindow.update', { ...roofIds(ids), ...p });
  const anchor = common(roofs.map((r) => r.anchor));
  const [head, slope] = [common(roofs.map((r) => r.head)), common(roofs.map((r) => r.slope))];
  const fits = roofs.every((r) => r.inRafterBay);
  return (
    <>
      <PieceType s={s} list={list} ids={ids} />
      <Row label="Spodní hrana nad podlahou" k="sill" v="sc">
        <NumField
          testid="window-sill"
          value={common(list.map((p) => p.sill))}
          onSet={(sill) => update({ sill })}
        />
      </Row>
      <Value label="Horní hrana / sklon" testid="roof-window-head">
        {head === null ? 'různá' : `${mm(head)} mm`} / {slope === null ? 'různý' : `${mm(slope)}°`}
      </Value>
      <Row label="Při změně střechy">
        <Pick
          testid="roof-window-anchor"
          value={anchor ?? ''}
          mixed={anchor === null}
          options={ANCHORS}
          onPick={(v) => update({ anchor: v })}
        />
      </Row>
      <div class="fp-buttons">
        <Btn
          testid="roof-window-fit"
          disabled={!fits}
          title={fits ? undefined : 'Okno se do pole mezi krokvemi nevejde, nebo střecha nemá krov'}
          onClick={() => s.run('roofWindow.fitRafters', roofIds(ids))}
        >
          Do pole mezi krokve
        </Btn>
      </div>
      <StatusRow list={list} onPick={(status) => update({ status })} />
    </>
  );
}

function pieceSum(list: readonly Piece[], roof: boolean): string {
  const sill = common(list.map((p) => p.sill));
  if (roof) return sill === null ? 'různá spodní hrana' : `spodní hrana ${mm(sill)}`;
  const hand = common(list.map(handSide));
  return [
    list.every((p) => p.type.kind === 'window') && (sill === null ? 'různý parapet' : `parapet ${mm(sill)}`),
    hand ? handNames(list)[hand] : 'levé i pravé',
    statusName(common(list.map((p) => p.status))),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function pieceSection(s: Session, list: readonly Piece[]): PanelSection {
  const ids = list.map((p) => p.id);
  const roof = !!list[0]?.roof;
  const Body = roof ? RoofPiece : WallPiece;
  return {
    id: 'piece',
    icon: 'piece',
    title: list.length === 1 ? 'Tento kus' : 'Tyto kusy',
    sum: pieceSum(list, roof),
    body: <Body s={s} list={list} ids={ids} />,
  };
}
