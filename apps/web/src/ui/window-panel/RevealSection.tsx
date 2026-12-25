// Sekce Ostění a zateplení info panelu okna a dveří (etapa O1; připomínka uživatele 2026-12-25): zateplení přes rám
// a v ostění na stranách a nahoře a napojení vrstev stěny jen u vybraných kusů, odkaz na totéž u celého typu.
import type { Session } from '../../session/session.ts';
import { openWindowReveal } from '../../session/window-state.ts';
import { mm } from '../field-picture/drawing.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { LinkBtn, Pick, Row, type Option } from '../field-picture/parts.tsx';
import { nameIn, REVEAL_WRAP_NAMES } from '../type-editor/window-types/options.ts';
import { hasTop, overlapOf, revealThickness } from '../window-picture/parts.ts';
import type { PanelSection } from './parts.tsx';
import { common, shownType, type Piece } from './pieces.ts';

interface Props {
  readonly s: Session;
  readonly list: readonly Piece[];
  readonly ids: readonly string[];
}

/** Míra zateplení kusu: přepis kusu, hodnota bez něj a zápis (null = podle typu). */
interface Size {
  readonly label: string;
  readonly testid: string;
  readonly k: string;
  readonly v: string;
  readonly own: (p: Piece) => number | null;
  readonly base: (p: Piece) => number;
  /** Hodnota bez přepisu se bere ze stran kusu, ne z typu. */
  readonly follows?: (p: Piece) => boolean;
  readonly write: (s: Session, openingIds: readonly string[], v: number | null) => void;
}

const setReveal = (key: string) => (s: Session, openingIds: readonly string[], v: number | null) =>
  void s.run('opening.setReveal', { openingIds, [key]: v });
/** Kus se svými mírami na stranách – z nich se bere nahoře, když typ vlastní horní míru nemá. */
const seen = (p: Piece) => shownType(p.type, p, {});
const bare = (p: Piece) => seen({ ...p, overlapTop: null, insulationRevealTop: null });

const SIDE_SIZES: readonly Size[] = [
  {
    label: 'Zateplení přes rám',
    testid: 'window-insulation-overlap',
    k: 'overlap',
    v: 'pl',
    own: (p) => p.overlap,
    base: (p) => overlapOf(p.type),
    write: (s, openingIds, overlap) => void s.run('opening.setInsulationOverlap', { openingIds, overlap }),
  },
  {
    label: 'Zateplení v ostění',
    testid: 'window-insulation-reveal',
    k: 'overlap insreveal',
    v: 'pl',
    own: (p) => p.insulationReveal,
    base: (p) => revealThickness(p.type),
    write: setReveal('insulation'),
  },
];
const TOP_SIZES: readonly Size[] = [
  {
    label: 'Zateplení přes rám nahoře',
    testid: 'window-insulation-overlap-top',
    k: 'overlaptop',
    v: 'sc',
    own: (p) => p.overlapTop,
    base: (p) => overlapOf(bare(p), true),
    follows: (p) => p.type.insulationOverlapTop === undefined,
    write: setReveal('overlapTop'),
  },
  {
    label: 'Zateplení v ostění nahoře',
    testid: 'window-insulation-reveal-top',
    k: 'overlaptop insrevealtop',
    v: 'sc',
    own: (p) => p.insulationRevealTop,
    base: (p) => revealThickness(bare(p), true),
    follows: (p) => p.type.insulationRevealTop === undefined,
    write: setReveal('insulationTop'),
  },
];

function SizeRow({ s, list, ids, size, sided }: Props & { size: Size; sided: boolean }) {
  const own = common(list.map((p) => size.own(p) ?? -1));
  const base = common(list.map(size.base));
  const follows = !!size.follows && list.every(size.follows);
  const text = base === null ? 'z typu' : `z typu ${mm(base)}`;
  const set = (v: number | null) => size.write(s, ids, v);
  return (
    <Row label={sided ? `${size.label} na stranách` : size.label} k={size.k} v={size.v}>
      <NumField
        testid={size.testid}
        value={own === -1 ? (base ?? 0) : own}
        onSet={set}
        {...(own === null
          ? {}
          : {
              empty: {
                text: follows ? 'jako strany' : text,
                words: follows,
                on: own === -1,
                onClear: () => set(null),
              },
            })}
      />
    </Row>
  );
}

const SIDES = [
  ['exterior', 'Vrstvy stěny vně'],
  ['interior', 'Vrstvy stěny uvnitř'],
] as const;
const OWN_WRAPS: readonly Option[] = REVEAL_WRAP_NAMES;

/** Napojení vrstev stěny do ostění jen u těchto kusů (O1); „z typu“ přepis zruší. */
function Wraps({ s, list, ids }: Props) {
  return (
    <>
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
              onPick={(v) => s.run('opening.setReveal', { openingIds: ids, [side]: v })}
            />
          </Row>
        );
      })}
    </>
  );
}

const frameless = (list: readonly Piece[]) => list.some((p) => p.type.frameless);

function Body({ s, list, ids }: Props) {
  const top = list.every((p) => hasTop(p.type));
  const type = common(list.map((p) => p.type));
  const row = (size: Size, sided: boolean) => (
    <SizeRow key={size.testid} s={s} list={list} ids={ids} size={size} sided={sided} />
  );
  return (
    <>
      {frameless(list) ? (
        <p class="fp-note">Bezrámové okno: stěna překryje celý rám, zateplení se nenastavuje.</p>
      ) : (
        <>
          {SIDE_SIZES.map((x, i) => {
            const above = TOP_SIZES[i];
            return [row(x, top), top && above && row(above, false)];
          })}
          <Wraps s={s} list={list} ids={ids} />
        </>
      )}
      {type && (
        <LinkBtn testid="window-open-reveal" icon="pen" onClick={() => openWindowReveal(s, type.id)}>
          Ostění celého typu {type.mark}…
        </LinkBtn>
      )}
    </>
  );
}

/** „přes rám 30 · nahoře 0 · vlastní“ – do úzkého sloupce se delší nevejde. */
export function revealSum(list: readonly Piece[]): string {
  if (frameless(list)) return 'bezrámové';
  const side = common(list.map((p) => overlapOf(seen(p))));
  const top = common(list.map((p) => overlapOf(seen(p), true)));
  const wraps = list.flatMap((p) => [p.wraps.exterior, p.wraps.interior]);
  const own = list.some((p) =>
    [p.overlap, p.overlapTop, p.insulationReveal, p.insulationRevealTop].some((v) => v !== null),
  );
  return [
    `přes rám ${side === null ? 'různé' : mm(side)}`,
    top !== side && `nahoře ${top === null ? 'různé' : mm(top)}`,
    own || wraps.some((v) => v !== null) ? 'vlastní' : 'z typu',
  ]
    .filter(Boolean)
    .join(' · ');
}

export const revealSection = (s: Session, list: readonly Piece[]): PanelSection => ({
  id: 'reveal',
  icon: 'layers',
  title: 'Ostění a zateplení',
  sum: revealSum(list),
  body: <Body s={s} list={list} ids={list.map((p) => p.id)} />,
});
