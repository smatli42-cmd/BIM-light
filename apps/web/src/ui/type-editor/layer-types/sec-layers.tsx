// Sekce Skladba (docs/maketa-editor-typu-ostatni.md 1): výběr skladby, společný seznam vrstev, sdílení s jinými typy
// a „Ze vzoru…“ u ploché střechy.
import {
  bandName,
  compositionSharers,
  layerOverhang,
  LINE_SHEET,
  rafterMaterial,
  type LayerFunction,
  type LayerVariable,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { LinkBtn, Pick, Row, Seg, Stack, type Option } from '../../field-picture/parts.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { Check } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { IconNote, MaterialRow, Note, Num } from './controls.tsx';
import {
  compositionOptions,
  layerTarget,
  typesOf,
  updateLayer,
  type LayerCtx,
  type LayerKind,
} from './ctx.ts';
import { extendId, slopedIndex } from './fields.ts';
import { LayerList } from './LayerList.tsx';
import { FlatRoofTemplates } from './TemplateMenu.tsx';
import { layersSum } from './summary.ts';

const FUNCTIONS: readonly (readonly [LayerFunction, string])[] = [
  ['core', 'jádro'],
  ['insulation', 'izolace'],
  ['finish', 'povrch'],
];
const REVEALS: readonly Option[] = [
  ['auto', 'auto'],
  ['wrap', 'ano'],
  ['stop', 'ne'],
];
const LINES: Readonly<Record<LayerKind, readonly Option[]>> = {
  wallType: [
    ['none', 'ne'],
    ['outer', 'vně'],
    ['inner', 'uvnitř'],
  ],
  slabType: [
    ['none', 'ne'],
    ['outer', 'nahoře'],
    ['inner', 'dole'],
  ],
  roofType: [
    ['none', 'ne'],
    ['outer', 'nahoře'],
    ['inner', 'dole'],
  ],
};
const SHEET_LINES: readonly Option[] = [
  ['none', 'ne'],
  ['inner', 'ano'],
];
const VARIABLES: readonly (readonly [LayerVariable | 'none', string])[] = [
  ['none', 'stálá'],
  ['slope', 've spádu'],
  ['level', 'vyrovnává'],
];
export const OVERHANGS: readonly Option[] = [
  ['auto', 'auto'],
  ['continue', 'ano'],
  ['rafters', 'jen krokve'],
  ['stop', 'ne'],
];
const AUTO = { continue: 'ano', rafters: 'jen krokve', stop: 'ne' } as const;

function CompositionPick({ c }: { c: LayerCtx }) {
  const set = (compositionId: string) =>
    c.kind === 'wallType'
      ? c.run('wallType.setComposition', { bandIndex: c.band, compositionId })
      : c.run(`${c.kind}.update`, { compositionId });
  return (
    <Row label="Skladba" box>
      <Pick
        testid="composition-select"
        value={c.c.id}
        options={compositionOptions(c, c.c.id)}
        onPick={(id) => (set(id), c.select(null))}
      />
    </Row>
  );
}

/** Kolik typů skladbu sdílí a tlačítko, které typu dá vlastní. */
function Shared({ c }: { c: LayerCtx }) {
  const types = compositionSharers(c.m, c.c.id);
  const n = types.length;
  if (n < 2) return null;
  const mark = typesOf(c.m, c.kind)[c.id]?.mark || 'tento typ';
  return (
    <IconNote icon="tpl-link" testid="composition-shared">
      <span title={types.map((t) => `${t.mark} ${t.name}`.trim()).join(', ')}>
        Skladbu sdílí {n} {n < 5 ? 'typy' : 'typů'}
      </span>{' '}
      – změní se {n === 2 ? 'oba' : 'všechny'}.{' '}
      <LinkBtn testid="composition-own" onClick={() => void c.s.run('composition.makeOwn', layerTarget(c))}>
        Jen pro {mark}
      </LinkBtn>
    </IconNote>
  );
}

function FunctionRow({ c, i }: { c: LayerCtx; i: number }) {
  return (
    <Row label="Funkce" box>
      <Seg
        label="Funkce vrstvy"
        testid="layer-function"
        options={FUNCTIONS}
        value={c.layers[i]?.function ?? 'finish'}
        onPick={(fn) => updateLayer(c, i, { function: fn })}
      />
    </Row>
  );
}

/** Čára na hraně vrstvy v řezu; u fólie jedna čára, takže strana se nevybírá. */
function LineRow({ c, i }: { c: LayerCtx; i: number }) {
  const l = c.layers[i];
  const sheet = (l?.thickness ?? 0) <= LINE_SHEET;
  return (
    <Row label="Čára v řezu" box>
      <Seg
        label="Čára vrstvy v řezu, i když jsou hranice vrstev skryté"
        testid="layer-line"
        options={sheet ? SHEET_LINES : LINES[c.kind]}
        value={sheet && l?.line ? 'inner' : (l?.line ?? 'none')}
        onPick={(line) => updateLayer(c, i, { line })}
      />
    </Row>
  );
}

const wallDetail = (c: LayerCtx, i: number) => (
  <>
    <FunctionRow c={c} i={i} />
    <LineRow c={c} i={i} />
    <Num c={c} id={extendId('top', i)} />
    <Num c={c} id={extendId('bottom', i)} />
    <Check
      testid="layer-variable"
      label="Vyrovnává šikmou stěnu"
      on={c.layers[i]?.variable === 'slope'}
      onSet={(on) => updateLayer(c, i, { variable: on ? 'slope' : 'none' })}
    />
    <Row label="Zalomit do ostění" box>
      <Seg
        label="Zalomit do ostění oken a dveří"
        testid="layer-reveal"
        options={REVEALS}
        value={c.layers[i]?.reveal ?? 'auto'}
        onPick={(reveal) => updateLayer(c, i, { reveal })}
      />
    </Row>
    <Note>
      <b>Auto</b> = povrch u líce a vnější zateplení ano, jádro a vnitřní izolace ne.
    </Note>
  </>
);

function slabDetail(c: LayerCtx, i: number) {
  const k = i === slopedIndex(c.layers) ? { k: `slp l${c.layers.length - i}`, v: 'ed' } : {};
  return (
    <>
      <FunctionRow c={c} i={i} />
      <LineRow c={c} i={i} />
      <Row label="Tloušťka" box {...k}>
        <Pick
          testid="layer-variable"
          value={c.layers[i]?.variable ?? 'none'}
          options={VARIABLES}
          onPick={(variable) => updateLayer(c, i, { variable })}
        />
      </Row>
    </>
  );
}

function roofDetail(c: LayerCtx, i: number) {
  const auto = layerOverhang(
    c.layers.map(({ overhang: _o, ...l }) => l),
    i,
    c.m.materials,
  );
  const own = c.layers[i]?.overhang ?? 'auto';
  const set = (overhang: string, extra?: object) =>
    c.run('roofType.setLayerOverhang', { layerIndex: i, overhang, ...extra });
  return (
    <>
      <FunctionRow c={c} i={i} />
      <LineRow c={c} i={i} />
      <Stack label="V přesahu pokračuje" k={`raf l${c.layers.length - i}`} v="ea">
        <Seg
          label="V přesahu pokračuje"
          testid="layer-overhang"
          options={OVERHANGS}
          value={own}
          onPick={(overhang) => set(overhang)}
        />
      </Stack>
      {layerOverhang(c.layers, i, c.m.materials) === 'rafters' && (
        <MaterialRow
          s={c.s}
          title="Materiál krokví"
          k={`raf l${c.layers.length - i}`}
          v="ea"
          testid="layer-rafter-material"
          label={`materiál krokví v přesahu, vrstva ${c.layers.length - i}`}
          value={rafterMaterial(c.m, c.layers[i])}
          onPick={(materialId) => set(own, { materialId })}
        />
      )}
      <Note>
        <b>Auto</b> = podle polohy, tady: {AUTO[auto]}. Vrstvy nad krokvemi ano, nosná jen krokve, pod nimi
        ne.
      </Note>
    </>
  );
}

function BandPick({ c }: { c: LayerCtx }) {
  const t = c.m.wallTypes[c.id];
  if (!t || t.bands.length < 2) return null;
  return (
    <Row label="Pás stěny" box>
      <Seg
        label="Pás stěny"
        testid="wall-band"
        options={t.bands.map((_, i) => [String(i), bandName(t, i).replace(' pás', '')] as const).reverse()}
        value={String(c.band)}
        onPick={(v) => c.setBand(Number(v))}
      />
    </Row>
  );
}

/** Ploché střechy: nový typ ze vzoru rovnou u skladby. */
function FromTemplate({ c }: { c: LayerCtx }) {
  if (c.m.slabTypes[c.id]?.slabFunction !== 'roof') return null;
  return (
    <Popover
      class="fp-btn"
      testid="layer-from-template"
      title="Nový typ ploché střechy podle vzoru skladby"
      card
      right
      panelClass="ts-pop lt-templates"
      button="Ze vzoru…"
    >
      {(close) => <FlatRoofTemplates s={c.s} close={close} />}
    </Popover>
  );
}

export function layersSection(c: LayerCtx): TypeSection {
  const detail = { wallType: wallDetail, slabType: slabDetail, roofType: roofDetail }[c.kind];
  const keys = c.layers.map((_, i) => `l${i + 1} l${i + 1}extt l${i + 1}extb`).join(' ');
  const cap: ComponentChildren = (
    <>
      <b>Najeď na vrstvu</b> v seznamu nebo v řezu – zvýrazní se obojí. Kótu tloušťky přepíšeš kliknutím.
    </>
  );
  return {
    id: 'layers',
    icon: 'layers',
    title: 'Skladba',
    sum: layersSum(c.m, c.layers, c.kind === 'slabType'),
    view: 'sc',
    keys: `${keys} tot`,
    cap,
    body: () => (
      <>
        <BandPick c={c} />
        <CompositionPick c={c} />
        <LayerList c={c} detail={(i) => detail(c, i)} extra={<FromTemplate c={c} />} />
        <Shared c={c} />
      </>
    ),
  };
}
