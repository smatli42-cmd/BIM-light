// Sekce jen pro střechu (docs/maketa-editor-typu-ostatni.md 2.3): Přesah, Podbití, Čelní prkno a žlab. Zápis příkazy
// roofType.setOverhang, setLayerOverhang a setEdgeProfiles.
import {
  GUTTER_SIZES,
  layerOverhang,
  rafterMaterial,
  type Model,
  type RoofType,
  type Soffit,
} from '@bim-light/core';
import { flag } from '../../../flags.ts';
import { Row, Seg, Stack } from '../../field-picture/parts.tsx';
import { FASCIA_TILES, GUTTER_TILES, soffitTile } from '../../layer-picture/index.ts';
import { Check, Tiles } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { IconNote, MaterialRow, Num } from './controls.tsx';
import type { LayerCtx } from './ctx.ts';
import { DEFAULT_RAFTER } from './fields.ts';
import { OVERHANGS } from './sec-layers.tsx';
import { edgeSum, overhangSum, soffitSum } from './summary.ts';

/** Krokve v přesahu = volba nosné vrstvy, aby šla najít bez listování vrstvami. */
function Rafters({ c }: { c: LayerCtx }) {
  const i = c.layers.map((l) => l.function).lastIndexOf('core');
  if (i < 0 || i === c.layers.length - 1) return null;
  const own = c.layers[i]?.overhang ?? 'auto';
  const set = (p: object) => c.run('roofType.setLayerOverhang', { layerIndex: i, overhang: own, ...p });
  return (
    <>
      <Stack label="Krokve v přesahu" k="raf" v="ea">
        <Seg
          label="Krokve v přesahu"
          testid="overhang-core"
          options={OVERHANGS}
          value={own}
          onPick={(overhang) => set({ overhang })}
        />
      </Stack>
      {layerOverhang(c.layers, i, c.m.materials) === 'rafters' && (
        <MaterialRow
          s={c.s}
          title="Materiál krokví"
          k="raf"
          v="ea"
          testid="overhang-rafter-material"
          label="materiál krokví v přesahu"
          value={rafterMaterial(c.m, c.layers[i])}
          onPick={(materialId) => set({ materialId })}
        />
      )}
    </>
  );
}

export const overhangSection = (c: LayerCtx, t: RoofType): TypeSection => ({
  id: 'over',
  icon: 'extend',
  title: 'Přesah',
  sum: overhangSum(t, t.overhang?.rafterWidth ?? DEFAULT_RAFTER),
  view: 'ea',
  keys: 'off raf rw ov',
  body: () => (
    <>
      <Num c={c} id="tl-offset" />
      <Rafters c={c} />
      <Num c={c} id="tl-rafter" />
      <IconNote icon="info">Délku přesahu má každá hrana střechy svou – táhne se v půdorysu.</IconNote>
    </>
  ),
});

const SOFFITS = [
  ['none', 'bez podbití'],
  ['parallel', 's krokvemi'],
  ['horizontal', 'vodorovně'],
  ['hollow', 'dutý bedněný'],
] as const;

/** Dlaždice kreslí skutečný okap typu: přepočítají se jen při změně typu nebo materiálů. */
const drawn = new WeakMap<
  RoofType,
  { m: Model['materials']; c: Model['compositions']; h: unknown; svg: readonly string[] }
>();
function soffitTiles(m: Model, t: RoofType): readonly string[] {
  const known = drawn.get(t);
  if (known && known.m === m.materials && known.c === m.compositions && known.h === m.display.hatches)
    return known.svg;
  const svg = SOFFITS.map(([k]) => soffitTile(m, t, k));
  drawn.set(t, { m: m.materials, c: m.compositions, h: m.display.hatches, svg });
  return svg;
}

export function soffitSection(c: LayerCtx, t: RoofType): TypeSection {
  const { eave = null, gable = null } = t.overhang ?? {};
  const hollow = eave?.placement === 'hollow' || flag('okap-vikyre');
  const set = (which: 'eave' | 'gable', x: Partial<Soffit> | null) =>
    c.run('roofType.setOverhang', { [which]: x });
  return {
    id: 'soffit',
    icon: 'place-under',
    title: 'Podbití',
    sum: soffitSum(t),
    view: 'ea',
    keys: 'sof sofh sofg',
    body: () => (
      <>
        <Tiles
          label="Podbití okapu"
          testid="soffit-eave"
          k="sof"
          v="ea"
          cols={hollow ? 2 : 3}
          items={SOFFITS.map(([k, name], i) => [k, name, soffitTiles(c.m, t)[i] ?? ''] as const).filter(
            ([k]) => k !== 'hollow' || hollow,
          )}
          value={eave?.placement ?? 'none'}
          onPick={(v) => set('eave', v === 'none' ? null : { placement: v as Soffit['placement'] })}
        />
        {eave && (
          <MaterialRow
            s={c.s}
            k="sof"
            v="ea"
            testid="soffit-eave-material"
            label="materiál podbití okapu"
            value={eave.materialId}
            onPick={(materialId) => set('eave', { materialId })}
          />
        )}
        <Num c={c} id="tl-soffit" />
        <Num c={c} id="tl-soffit-height" />
        <Check
          k="sofg"
          v="st"
          testid="soffit-gable"
          label="Podbití štítu"
          on={!!gable}
          onSet={(on) => set('gable', on ? {} : null)}
        />
        {gable && (
          <MaterialRow
            s={c.s}
            k="sofg"
            v="st"
            testid="soffit-gable-material"
            label="materiál podbití štítu"
            value={gable.materialId}
            onPick={(materialId) => set('gable', { materialId })}
          />
        )}
        <Num c={c} id="tl-soffit-gable" />
      </>
    ),
  };
}

const FASCIAS = [
  ['none', 'bez prkna'],
  ['eave', 'na okapu'],
  ['eave-gable', 'okap i štít'],
] as const;
const GUTTERS = [
  ['none', 'bez žlabu'],
  ['half', 'půlkruhový'],
  ['box', 'hranatý'],
] as const;

function FasciaFields({ c, t }: { c: LayerCtx; t: RoofType }) {
  const f = t.edgeProfiles?.fascia ?? null;
  const set = (fascia: object | null) => c.run('roofType.setEdgeProfiles', { fascia });
  return (
    <>
      <Tiles
        label="Čelní prkno"
        testid="roof-fascia"
        k="fas"
        v="ea"
        cols={3}
        items={FASCIAS.map(([k, name]) => [k, name, FASCIA_TILES[k]] as const)}
        value={f?.edges ?? 'none'}
        onPick={(edges) => set(edges === 'none' ? null : { edges })}
      />
      {f && (
        <MaterialRow
          s={c.s}
          k="fas"
          v="ea"
          testid="roof-fascia-material"
          label="materiál čelního prkna"
          value={f.materialId}
          onPick={(materialId) => set({ materialId })}
        />
      )}
      <Num c={c} id="tl-fascia" />
      <Num c={c} id="tl-fascia-height" />
    </>
  );
}

function GutterFields({ c, t }: { c: LayerCtx; t: RoofType }) {
  const g = t.edgeProfiles?.gutter ?? null;
  const set = (gutter: object | null) => c.run('roofType.setEdgeProfiles', { gutter });
  return (
    <>
      <Tiles
        label="Okapní žlab"
        testid="roof-gutter"
        k="gut"
        v="ea"
        cols={3}
        items={GUTTERS.map(([k, name]) => [k, name, GUTTER_TILES[k]] as const)}
        value={g?.shape ?? 'none'}
        onPick={(shape) => set(shape === 'none' ? null : { shape })}
      />
      {g && (
        <>
          <Row label="Velikost" k="guts" v="ea" box>
            <Seg
              label="Velikost žlabu"
              testid="roof-gutter-size"
              options={GUTTER_SIZES.map((v) => [String(v), String(v)] as const)}
              value={String(g.size)}
              onPick={(v) => set({ size: Number(v) })}
            />
          </Row>
          <MaterialRow
            s={c.s}
            k="gut"
            v="ea"
            testid="roof-gutter-material"
            label="materiál žlabu"
            value={g.materialId}
            onPick={(materialId) => set({ materialId })}
          />
        </>
      )}
    </>
  );
}

export const profilesSection = (c: LayerCtx, t: RoofType): TypeSection => ({
  id: 'edge',
  icon: 'slab-edge',
  title: 'Čelní prkno a žlab',
  sum: edgeSum(t),
  view: 'ea',
  keys: 'fas fash gut guts',
  body: () => (
    <>
      <FasciaFields c={c} t={t} />
      <GutterFields c={c} t={t} />
    </>
  ),
});
