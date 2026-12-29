// Vybraný zařizovací předmět v panelu předmětu (maketa, scéna Vybrané umyvadlo): druh, míra na osu, stěna, volno vpředu
// a u staršího volného kusu uchycení ke stěně. Vše jde týmiž příkazy, jaké má AI.
import {
  attachTarget,
  allRoomGeometry,
  axisValue,
  findWall,
  fixtureState,
  formatLength,
  isFixture,
  isWallFixture,
  isWallFront,
  pieceFootprint,
  roomAt,
  roomLabel,
  spotOfItem,
  stopName,
  WC_LID,
  type AxisSide,
  type FixtureSpot,
  type Id,
  type Item,
} from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { fixtureLimits } from '../../session/fixture-limits.ts';
import { frontName } from '../../session/fixture-texts.ts';
import { templateKeyOf, wallKindsOf } from '../../session/fixtures.ts';
import type { Session } from '../../session/session.ts';
import type { ItemFields } from '../cabinet-menu/new/ItemField.tsx';
import { Act, Note, Row } from '../cabinet-menu/parts.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { MountSection } from '../item/MountInfo.tsx';
import { KindTiles } from './KindTiles.tsx';
import '../../styles/fixtures.css';

type P = { s: Session; it: Item };

/** Ukazují se u kusu údaje zařizovacího předmětu? */
export const fixtureShown = ({ s, it }: P): boolean =>
  flag('zarizovaci-predmety') && isWallFixture(s.model, it);

/** Mají volby předmětu (Odkap: Vpravo / Vlevo) nad sebou název? I u předmětů v desce. */
export const choicesNamed = ({ s, it }: P): boolean => flag('zarizovaci-predmety') && isFixture(s.model, it);

const hostWall = (it: Item) => {
  const h = it.mount?.kind === 'face' ? it.mount.host : undefined;
  return h && 'wall' in h ? h : null;
};

/** Krátké popisky měr podle makety („Horní hrana“ místo „Horní hrana nad podlahou“). */
export const FIXTURE_LABEL = (label: string): string => label.replace(/ nad podlahou$/, '');

type Fields = Pick<Parameters<typeof ItemFields>[0], 'params' | 'values' | 'on'>;

/** Závěsné WC má v panelu Horní hranu mísy jako maketa, výkres i výpis; uložená míra je výška sedátka nad ní. */
export function rimFields(template: string, f: Fields): Fields {
  if (template !== 'wcWall') return f;
  const { seat } = f.values;
  const spec = f.params.find((x) => x.key === 'seat');
  // Mez šablony platí pro sedátko; mimo ni se vezme krajní míra, hláška by psala číslo, které v panelu není.
  const stored = (rim: number) => Math.min(spec?.max ?? Infinity, Math.max(spec?.min ?? 0, rim + WC_LID));
  return {
    params: f.params.map((x) => (x.key === 'seat' ? { ...x, label: 'Horní hrana' } : x)),
    values: { ...f.values, ...(typeof seat === 'number' && { seat: seat - WC_LID }) },
    on: (p) => f.on({ ...p, ...(typeof p['seat'] === 'number' && { seat: stored(p['seat']) }) }),
  };
}

/** Označení typu a místnost: „U1 · 1.01 Koupelna“. */
export function fixtureSubtitle({ s, it }: P): string {
  const m = s.model;
  const at = pieceFootprint(m, it.id)?.center;
  const room = at ? roomLabel(m, roomAt(m, allRoomGeometry(m, it.storeyId), at)) : '';
  return [m.itemTypes[it.typeId]?.mark, room].filter((x) => x).join(' · ');
}

/** Stěna slovy: název jejího typu, u předstěny její výška. */
const wallName = (s: Session, id: Id): string => {
  const w = findWall(s.model, id);
  if (w && isWallFront(w)) return frontName(w);
  return s.model.wallTypes[w?.typeId ?? '']?.name ?? 'stěna';
};

export function FixtureKinds({ s, it }: P) {
  const template = templateKeyOf(s.model, it.id);
  return (
    <KindTiles
      m={s.model}
      kinds={wallKindsOf(template)}
      value={template}
      on={(next) => s.run('item.changeKind', { itemId: it.id, template: next })}
    />
  );
}

function AxisFields({ s, it, spot }: P & { spot: FixtureSpot }) {
  const field = (side: AxisSide) => {
    const stop = spot.stops[side];
    return (
      <Num
        key={side}
        label={`Osa od ${stopName(s.model, stop)}`}
        testid={`fixture-axis-${side}`}
        of={`${it.id}/${stop.id}`}
        value={Math.round(axisValue(stop, spot.t) * 100) / 100}
        on={(value) => s.run('element.setDistance', { elementId: it.id, side, value })}
      />
    );
  };
  return (
    <div class="cp-row3 fx-axis">
      {field('left')}
      {field('right')}
    </div>
  );
}

/** Volno vpředu a nálezy kontroly u tohoto kusu. */
function State({ s, it }: P) {
  const limits = fixtureLimits();
  const { issues, front } = useMemo(() => fixtureState(s.model, it, limits), [s.model, it, limits]);
  if (issues.length)
    return (
      <div class="fx-warn" data-testid="fixture-issues">
        {issues.map((i) => (
          <p key={i.message}>{i.message}</p>
        ))}
      </div>
    );
  if (!front) return null;
  return (
    <p class="fx-ok" data-testid="fixture-ok">
      {`✓ Volno vpředu ${formatLength(front.free)}, stačí ${formatLength(front.need)}. Dveře nezasahují.`}
    </p>
  );
}

function Attach({ s, it }: P) {
  const why = useMemo(() => {
    const r = attachTarget(s.model, it);
    return 'why' in r ? r.why : null;
  }, [s.model, it]);
  return (
    <>
      <Act
        testid="fixture-attach"
        full
        main={!why}
        run={() => void s.run('item.attachToWall', { itemId: it.id })}
      >
        Uchytit ke stěně
      </Act>
      {why && (
        <Note>
          <span data-testid="fixture-attach-why">{why}</span>
        </Note>
      )}
    </>
  );
}

export function FixturePlace({ s, it, open }: P & { open: () => void }) {
  const wall = hostWall(it);
  const spot = useMemo(() => (wall ? spotOfItem(s.model, it) : null), [s.model, it]);
  return (
    <>
      {spot && !spot.line.arc && <AxisFields s={s} it={it} spot={spot} />}
      {it.mount?.kind === 'face' ? null : <Attach s={s} it={it} />}
      <State s={s} it={it} />
      {wall && (
        <div class="cm-sez">
          <Row
            testid="fixture-wall"
            name="Stěna"
            pic="stena"
            note={`${wallName(s, wall.wall)}, jde s ní`}
            run={open}
          />
        </div>
      )}
    </>
  );
}

export const FixtureWallPage = ({ s, it }: P) => (
  <div class="cm-dnes">
    <MountSection s={s} it={it} />
  </div>
);
