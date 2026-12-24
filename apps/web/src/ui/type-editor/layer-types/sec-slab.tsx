// Sekce jen pro desky (docs/maketa-editor-typu-ostatni.md 2.2): Spádová vrstva a Okraj a provoz ploché střechy, Druh
// desky, Vlastnosti a výpis.
import { DEFAULT_UPTURN, type LayerVariable, type SlabFunction, type SlabType } from '@bim-light/core';
import { Pick, Row, Seg } from '../../field-picture/parts.tsx';
import { comma, FUNCTION_TILES, layerViews, VARIABLE_TILES } from '../../layer-picture/index.ts';
import { Tiles } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { IconNote, Note, Num, YesNo } from './controls.tsx';
import { updateLayer, type LayerCtx } from './ctx.ts';
import { slopedIndex } from './fields.ts';
import { CompositionFields } from './sec-common.tsx';
import { SLAB_KINDS, SLAB_ORDER, slabKindSum } from './summary.ts';

type Variable = LayerVariable | 'none';
const NAMES: Readonly<Record<Variable, string>> = {
  none: 'bez spádu',
  slope: 've spádu',
  level: 'vyrovnává',
};

/** Vrstva, které se sekce týká: spádová (jinak vyrovnávací), bez ní vybraná nebo první izolace shora. */
function slopeTarget(c: LayerCtx): number {
  const now = slopedIndex(c.layers);
  if (now >= 0) return now;
  if (c.selected !== null) return c.selected;
  const insulation = c.layers.map((l) => l.function).lastIndexOf('insulation');
  return insulation >= 0 ? insulation : c.layers.length - 1;
}

function SlopeBody({ c }: { c: LayerCtx }) {
  const i = slopeTarget(c);
  const now: Variable = c.layers[i]?.variable ?? 'none';
  const k = `slp l${c.layers.length - i}`;
  const level = c.layers.findIndex((l) => l.variable === 'level');
  return (
    <>
      <Row label="Která vrstva" k={k} v="ed" box>
        <Pick
          testid="slope-layer"
          value={String(i)}
          options={layerViews(c.m, c.layers).map((l) => [String(l.index), `${l.no}. ${l.name}`] as const)}
          onPick={(v) => {
            updateLayer(c, Number(v), { variable: now === 'none' ? 'slope' : now });
            c.select(Number(v));
          }}
        />
      </Row>
      <Tiles
        label="Jak se mění"
        testid="slope-kind"
        k={k}
        v="ed"
        cols={3}
        items={(['none', 'slope', 'level'] as const).map((v) => [v, NAMES[v], VARIABLE_TILES[v]] as const)}
        value={now}
        onPick={(variable) => updateLayer(c, i, { variable })}
      />
      <Num c={c} id="tl-min" />
      {level >= 0 && level !== i && (
        <Note>
          Vyrovnávací vrstva je {c.layers.length - level}.{' '}
          {c.m.materials[c.layers[level]?.materialId ?? '']?.name}. Změníš ji v sekci Skladba.
        </Note>
      )}
      <Note>Ve spádu: klíny nebo spádový beton. Vyrovnává: terče nebo štěrk pod vodorovnou dlažbou.</Note>
      <IconNote icon="info">Spád, směr a vpusti má každá deska svoje – nastavíš je v info panelu.</IconNote>
    </>
  );
}

export function slopeSection(c: LayerCtx): TypeSection {
  const i = slopedIndex(c.layers);
  const l = c.layers[i];
  const name = l && `${c.layers.length - i}. ${c.m.materials[l.materialId]?.name ?? ''}`;
  return {
    id: 'slope',
    icon: 'slope',
    title: 'Spádová vrstva',
    sum: l ? `${name} · od ${comma(l.thickness)} mm` : 'bez spádové vrstvy',
    view: 'ed',
    keys: 'slp',
    body: () => <SlopeBody c={c} />,
  };
}

export const edgeSection = (c: LayerCtx, t: SlabType): TypeSection => ({
  id: 'edge',
  icon: 'slab-edge',
  title: 'Okraj a provoz',
  sum: `vytažení ${comma(t.upturn ?? DEFAULT_UPTURN)} · ${t.walkable ? 'pochozí' : 'nepochozí'}`,
  view: 'ed',
  keys: 'up walk',
  body: () => (
    <>
      <Num c={c} id="tl-upturn" />
      <Row label="Provoz na střeše" k="walk" v="ed" box>
        <Seg
          label="Provoz na střeše"
          testid="slab-walkable"
          options={[
            ['no', 'nepochozí'],
            ['yes', 'pochozí'],
          ]}
          value={t.walkable ? 'yes' : 'no'}
          onPick={(v) => c.run('slabType.update', { walkable: v === 'yes' })}
        />
      </Row>
      <Note>
        Kontrola hlídá vytažení nejméně 150 mm, u pochozí střechy atiku nebo zábradlí nejméně 1 000 mm.
      </Note>
    </>
  ),
});

export const kindSection = (c: LayerCtx, t: SlabType): TypeSection => ({
  id: 'kind',
  icon: 'library',
  title: 'Druh desky',
  sum: slabKindSum(t),
  view: 'sc',
  keys: '',
  body: () => (
    <>
      <div class="lt-kind">
        <Tiles
          label="Druh"
          testid="slab-kind"
          cols={3}
          v="sc"
          items={SLAB_ORDER.map((f) => [f, SLAB_KINDS[f][0], FUNCTION_TILES[f]] as const)}
          value={t.slabFunction}
          onPick={(f) => c.run('slabType.update', { slabFunction: f as SlabFunction })}
        />
      </div>
      <YesNo
        label="Nosná"
        testid="slab-bearing"
        on={t.loadBearing}
        onSet={(loadBearing) => void c.run('slabType.update', { loadBearing })}
      />
      <Note>
        Druh určuje, kam se typ v seznamu zařadí a jaké sekce má. Spád a okraj má jen plochá střecha.
      </Note>
    </>
  ),
});

/** Vlastnosti a výpis desky i střechy: skladba a její použití. */
export const listSection = (c: LayerCtx, mark: string, ifc: string): TypeSection => ({
  id: 'props',
  icon: 'contents',
  title: 'Vlastnosti a výpis',
  sum: [mark, ifc].filter(Boolean).join(' · '),
  view: 'd3',
  keys: '',
  body: () => <CompositionFields c={c} />,
});
