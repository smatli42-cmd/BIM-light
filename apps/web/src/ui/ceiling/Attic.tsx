// Podhled v podkroví (docs/navrh-podhledy, stav #podkrovi): kudy vede jako tři obrázky, míry, zlomy a výměry. Nabídne se
// jen pod šikmou střechou; všechno mění ceiling.setAttic, sklon a kolínko se čtou ze střechy a stěn.
import {
  ATTIC_DEFAULTS,
  ATTIC_PATHS,
  atticFits,
  atticGap,
  atticPath,
  FRONT_DEPTH,
  frontsDepth,
  heightRange,
  type AtticPath,
  type AtticSizes,
  type Ceiling,
  type CeilingJoint,
  type CeilingSolved,
  type CeilingSummary,
} from '@bim-light/core';
import { atticOn } from '../../session/ceiling-attic.ts';
import type { Session } from '../../session/session.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { Grid, Note, Section, Tile } from '../cabinet-menu/parts.tsx';
import { dec, m2, metres, mm } from './fields.tsx';
import { AtticPic } from './pics.tsx';

interface Q {
  readonly s: Session;
  readonly c: Ceiling;
  readonly solved: CeilingSolved;
  readonly sum: CeilingSummary;
}

/** Měkké dělení (\u00ad): v úzkém panelu se dlouhé slovo rozdělí spojovníkem, jinak není vidět. */
const NAMES: Readonly<Record<AtticPath, string>> = {
  rafters: 'Pod krokvemi',
  collar: 'S klešti\u00adnami',
  front: 'S před\u00adstěnou',
};
const JOINTS: readonly (readonly [CeilingJoint, string])[] = [
  ['flex', 'Pružný roh'],
  ['round', 'Oblý'],
  ['shadow', 'Stínová spára'],
];

const set = (q: Q, p: Record<string, unknown>) =>
  void q.s.run('ceiling.setAttic', { ceilingId: q.c.id, ...p });

/** Tři obrázky; druhý klik na stisknutý podhled zase narovná (`null`). */
export const AtticTiles = (p: { value: AtticPath | null; on: (path: AtticPath | null) => void }) => (
  <Section title="Kudy podhled vede">
    <Grid>
      {ATTIC_PATHS.map((path) => (
        <Tile
          key={path}
          testid={`ceiling-attic-${path}`}
          name={NAMES[path]}
          pic={<AtticPic path={path} />}
          on={p.value === path}
          run={() => p.on(p.value === path ? null : path)}
        />
      ))}
    </Grid>
  </Section>
);

/** Kudy vede vybraný podhled; mimo podkroví se nenabídne. */
export function AtticPaths(q: Q) {
  const { room } = q.solved;
  if (!atticOn() || !(q.c.attic || (room && atticFits(q.s.model, room)))) return null;
  return <AtticTiles value={atticPath(q.s.model, q.c.id)} on={(path) => set(q, { path: path ?? 'off' })} />;
}

/** Míra, kterou určuje střecha nebo stěna: jen ke čtení. */
const Given = (p: { label: string; testid: string; value: string }) => (
  <label class="cp-num" title="Bere se ze střechy a stěn">
    <span>{p.label}</span>
    <input type="text" readOnly tabIndex={-1} data-testid={p.testid} value={p.value} />
  </label>
);

const range = ([a, b]: readonly [number, number]) => (Math.abs(a - b) < 1 ? mm(a) : `${mm(a)} až ${mm(b)}`);

/** Meze pole Vodorovná část na celé mm, stejné jako v příkazu. */
function heightRule({ s, c }: Q) {
  const range = heightRange(s.model, c, 'floor');
  return range ? { min: Math.ceil(range.min), max: Math.floor(range.max) } : 'any';
}

function Sizes(q: Q & { readonly a: AtticSizes; readonly path: AtticPath }) {
  const { c, sum, solved, a, path } = q;
  const depth = frontsDepth(q.s.model, c.id);
  return (
    <Section title="Míry">
      {/* Po dvou: ve třech sloupcích by se popisek Vodorovná část ořízl. */}
      <div class="cp-row2">
        <Num
          label={path === 'rafters' ? 'Hřeben' : 'Vodorovná část'}
          testid="ceiling-attic-height"
          value={Math.round(sum.clearHeight)}
          of={c.id}
          rule={path === 'rafters' ? 'any' : heightRule(q)}
          on={(v) => set(q, { clearHeight: v })}
        />
        <Given
          label="Kolínko"
          testid="ceiling-attic-knee"
          value={a.kneeHeight ? range(a.kneeHeight) : 'není'}
        />
        <Given
          label="Sklon střechy"
          testid="ceiling-attic-slope"
          value={a.angles.length ? a.angles.map((v) => `${dec(v, v % 1 ? 1 : 0)}°`).join(', ') : 'není'}
        />
        <Num
          label="Pod krovem"
          testid="ceiling-attic-gap"
          value={Math.round(atticGap(c.attic ?? {}, solved.type) * 10) / 10}
          of={c.id}
          on={(v) => set(q, { gap: v })}
        />
      </div>
      {/* Na celou šířku, v polovině by se popisek ořízl. */}
      {path === 'front' && (
        <Num
          label="Odsazení předstěny"
          testid="ceiling-attic-depth"
          value={Math.round(depth ?? ATTIC_DEFAULTS.depth)}
          of={c.id}
          rule={FRONT_DEPTH}
          on={(v) => set(q, { depth: v })}
        />
      )}
      <Note>
        Sklon a kolínko se berou ze střechy a stěn. Pod krovem je mezera od střechy po viditelný líc.
      </Note>
    </Section>
  );
}

const Joints = (q: Q) => (
  <Section title="Zlomy">
    <div class="cp-row2">
      <Select
        label="Šikmina a strop"
        testid="ceiling-joint-flat"
        value={q.c.attic?.flatJoint ?? 'flex'}
        items={JOINTS}
        on={(flatJoint) => set(q, { flatJoint })}
      />
      <Select
        label="Šikmina a kolínko"
        testid="ceiling-joint-knee"
        value={q.c.attic?.kneeJoint ?? 'flex'}
        items={JOINTS}
        on={(kneeJoint) => set(q, { kneeJoint })}
      />
    </div>
  </Section>
);

/** Míry a zlomy podkroví. */
export function AtticFields(q: Q) {
  const path = atticPath(q.s.model, q.c.id);
  const a = q.sum.attic;
  if (!atticOn() || !path || !a) return null;
  return (
    <>
      <Sizes {...q} a={a} path={path} />
      <Joints {...q} />
    </>
  );
}

/** Řádky výměr podkroví (místo jednoho řádku Podhled). */
export function AtticAmounts({ a }: { a: AtticSizes }) {
  const { flat, knee, ridge } = a.joints;
  const rows: readonly (readonly [string, string, number, (v: number) => string])[] = [
    ['Šikminy', 'slope', a.slope, m2],
    ['Vodorovná část', 'flat', a.flat, m2],
    ['Kolínka', 'knee', a.knee, m2],
    ['Předstěny', 'front', a.front, m2],
    ['Zlomy', 'joints', flat + knee + ridge, metres],
  ];
  return (
    <>
      {rows
        .filter(([, , v]) => v > 0)
        .map(([name, id, v, text]) => (
          <tr key={id}>
            <td>{name}</td>
            <td data-testid={`ceiling-attic-sum-${id}`}>{text(v)}</td>
          </tr>
        ))}
    </>
  );
}
