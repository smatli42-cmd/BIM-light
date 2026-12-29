// Další sekce info panelu okna: podlaha a ostění (jen když je co nastavit), označení s typem popisky a zobrazení.
import { openingLabelShown, openingSpots, sillShapeOf, type Opening, type SillSide } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { ViewSection, viewSummary } from '../beam-panel/sections-view.tsx';
import { NumField } from '../field-picture/NumField.tsx';
import { Btn, Pick, Row, type Option } from '../field-picture/parts.tsx';
import { OpeningLabelFields } from '../infobox/OpeningLabelFields.tsx';
import { TextField } from '../type-editor/shell/inputs.tsx';
import type { PanelSection } from './parts.tsx';
import { common, type Piece } from './pieces.ts';

const FLOOR: readonly Option[] = [
  ['split', 'dělená v ose stěny'],
  ['ref', 'z místnosti u ref. líce'],
  ['opp', 'z místnosti u protějšího líce'],
  ['none', 'žádná'],
];
const JAMBS: readonly Option[] = [
  ['radial', 'kolmo k oblouku'],
  ['parallel', 'rovnoběžně s osou'],
];
const SILLS: readonly Option[] = [
  ['wall', 'podle stěny (oblouk)'],
  ['straight', 'rovný'],
];
const DISPLAY: readonly Option[] = [
  ['auto', 'automaticky'],
  ['cut', 'vždy řezem'],
  ['overhead', 'nad rovinou (dvojčerchovaně)'],
];

const inArc = (s: Session, o: Opening): boolean => {
  const w = s.model.elements[o.hostId];
  return w?.category === 'wall' && w.path.kind === 'arc';
};

/** Výběr společné hodnoty otvorů; `name` = příkaz jádra. */
function OpeningPick(p: {
  label: string;
  testid: string;
  values: readonly string[];
  options: readonly Option[];
  onPick: (v: string) => void;
}) {
  const now = common(p.values);
  return (
    <Row label={p.label}>
      <Pick testid={p.testid} value={now ?? ''} mixed={now === null} options={p.options} onPick={p.onPick} />
    </Row>
  );
}

/** Tvar parapetů v obloukové stěně, vnitřní a vnější zvlášť. */
function SillShapes({ s, list, ops }: { s: Session; list: readonly Piece[]; ops: readonly Opening[] }) {
  const has = (side: SillSide) =>
    list.every((p) => p.type.kind === 'window' && p.type.sills[side].on) && ops.every((o) => o.sill > 0);
  return (
    <>
      {(['inner', 'outer'] as const).filter(has).map((side) => (
        <OpeningPick
          key={side}
          label={side === 'inner' ? 'Vnitřní parapet' : 'Vnější parapet'}
          testid={`sill-shape-${side}`}
          values={ops.flatMap((o) => (o.fill ? [sillShapeOf(o.fill, side)] : []))}
          options={SILLS}
          onPick={(v) => s.run('opening.setSillShape', { openingIds: ops.map((o) => o.id), [side]: v })}
        />
      ))}
    </>
  );
}

interface HostProps {
  readonly s: Session;
  readonly list: readonly Piece[];
  readonly ops: readonly Opening[];
  readonly show: { readonly doors: boolean; readonly floor: boolean; readonly arc: boolean };
}

function HostBody({ s, list, ops, show: { doors, floor, arc } }: HostProps) {
  const ids = ops.map((o) => o.id);
  return (
    <>
      {doors && (
        <Row label="Výška nad podlahou" k="sill" v="sc">
          <NumField
            testid="window-sill"
            value={common(list.map((p) => p.sill))}
            onSet={(v) => s.run('opening.update', { openingIds: ids, sill: v })}
          />
        </Row>
      )}
      {floor && (
        <OpeningPick
          label="Podlaha v otvoru"
          testid="opening-floor-split"
          values={ops.map((o) => o.floorSplit ?? 'split')}
          options={FLOOR}
          onPick={(v) => s.run('opening.setFloorSplit', { openingIds: ids, split: v })}
        />
      )}
      {arc && (
        <OpeningPick
          label="Ostění v oblouku"
          testid="opening-jambs"
          values={ops.map((o) => o.jambs ?? 'radial')}
          options={JAMBS}
          onPick={(v) => s.run('opening.update', { openingIds: ids, jambs: v })}
        />
      )}
      {arc && <SillShapes s={s} list={list} ops={ops} />}
    </>
  );
}

/** Výška dveří nad podlahou, podlaha v otvoru a tvary v obloukové stěně; null = není co nastavit. */
export function hostSection(
  s: Session,
  list: readonly Piece[],
  ops: readonly Opening[],
): PanelSection | null {
  // Parapet samotných oken je v sekci Tento kus; u dveří a oken s dveřmi dohromady patří výška sem.
  const doors = list.some((p) => p.type.kind === 'door');
  const floor = ops.every((o) => o.sill <= 1);
  const arc = ops.every((o) => inArc(s, o));
  if (!doors && !floor && !arc) return null;
  const split = common(ops.map((o) => o.floorSplit ?? 'split'));
  const sill = common(list.map((p) => p.sill));
  const words = [
    floor && `podlaha ${FLOOR.find(([v]) => v === split)?.[1] ?? 'různá'}`,
    arc && 'oblouková stěna',
    !floor && doors && sill !== null && `${sill} mm nad podlahou`,
  ];
  return {
    id: 'host',
    icon: 'place-under',
    title: 'Podlaha a tvar otvoru',
    sum: words.filter(Boolean).join(' · '),
    body: <HostBody s={s} list={list} ops={ops} show={{ doors, floor, arc }} />,
  };
}

function TagRow({ s, p }: { s: Session; p: Piece }) {
  return (
    <Row label="Označení">
      <TextField
        testid="window-tag"
        value={p.tag}
        onSet={(v) => s.run('opening.setTag', { openingId: p.id, tag: v.trim() || null })}
      />
    </Row>
  );
}

function TagBody({ s, list, ops }: { s: Session; list: readonly Piece[]; ops: Opening[] }) {
  const [one] = list;
  const kind = common(list.map((p) => p.type.kind));
  // Popiska u otvoru ve stěně i popis střešního okna (DP-14) jdou posunout a vrátit.
  const ids = list.map((p) => p.id);
  const moved = ids.some((id) => (s.model.openings[id] ?? s.model.slabOpenings[id])?.fill?.tagOffset);
  return (
    <>
      {list.length === 1 && one && <TagRow s={s} p={one} />}
      <div class="fp-buttons">
        {kind && (
          <Btn
            testid="window-renumber"
            title={`Všechny ${kind === 'door' ? 'dveře' : 'okna i střešní'} v projektu podle polohy: podlaží, shora dolů, zleva doprava`}
            onClick={() => s.run('opening.renumberTags', { kind, order: 'position' })}
          >
            Přečíslovat {kind === 'door' ? 'dveře' : 'okna'}
          </Btn>
        )}
        {(ops.length > 0 || moved) && (
          <Btn
            testid="window-tag-reset"
            disabled={!moved}
            title={moved ? undefined : 'Popiska na výchozím místě je'}
            onClick={() => s.run('opening.setTagOffset', { openingIds: ids, offset: null })}
          >
            Popiska na výchozí místo
          </Btn>
        )}
      </div>
      {ops.length > 0 && kind && (
        <div class="wnp-labels">
          <OpeningLabelFields s={s} ops={ops} />
        </div>
      )}
    </>
  );
}

export function tagSection(s: Session, list: readonly Piece[], ops: Opening[]): PanelSection {
  const [one] = list;
  const [o] = ops;
  const shown = !o || openingSpots(s.model, o).some((spot) => openingLabelShown(s.model, o, spot));
  const where = one?.roof ? 'popiska ve střeše' : shown ? 'popiska u otvoru' : 'popiska skrytá';
  return {
    id: 'tag',
    icon: 'status-tag',
    title: 'Označení',
    sum: `${list.length === 1 ? one?.tag : list.map((p) => p.tag).join(', ')} · ${where}`,
    body: <TagBody s={s} list={list} ops={ops} />,
  };
}

/** Skrýt, izolovat, seskupit; u otvoru ve stěně i způsob kreslení v půdorysu. */
export function viewSection(s: Session, count: number, ops: readonly Opening[]): PanelSection {
  return {
    id: 'view',
    icon: 'eye',
    title: 'Zobrazení',
    sum: viewSummary(s, count).replace(' · bez skupiny', ''),
    body: (
      <>
        {ops.length > 0 && (
          <OpeningPick
            label="V půdorysu"
            testid="opening-plan-display"
            values={ops.map((o) => o.planDisplay ?? 'auto')}
            options={DISPLAY}
            onPick={(display) =>
              s.run('opening.setPlanDisplay', { openingIds: ops.map((o) => o.id), display })
            }
          />
        )}
        <ViewSection s={s} single />
      </>
    ),
  };
}
