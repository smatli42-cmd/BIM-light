// Nabídka Nový ▾ pro stěny, desky a střechy: vzory z knihovny jako miniatury skladeb a prázdný typ s jednou vrstvou;
// klik typ založí a otevře (docs/maketa-editor-typu-ostatni.md, část 1).
import {
  FLAT_ROOF_LIBRARY,
  ROOF_TYPE_LIBRARY,
  SLAB_TYPE_LIBRARY,
  uniqueName,
  WALL_TYPE_LIBRARY,
  type LayerFunction,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { TileButton } from '../shell/inputs.tsx';
import { typesOf, type LayerKind } from './ctx.ts';
import { thumb } from './groups.ts';
import { countText, totalText } from './summary.ts';

interface Template {
  readonly key: string;
  readonly name: string;
  /** Vrstvy odspodu / zevnitř. */
  readonly layers: readonly { readonly thickness: number; readonly function: LayerFunction }[];
}
type Group = readonly [title: string, list: readonly Template[]];

const isExternal = (t: (typeof WALL_TYPE_LIBRARY)[number]) => t.properties?.isExternal === true;
const slabs = (fn: string) => SLAB_TYPE_LIBRARY.filter((t) => t.slabFunction === fn);
const FLAT: Group = ['Ploché střechy', FLAT_ROOF_LIBRARY];
const GROUPS: Readonly<Record<LayerKind, readonly Group[]>> = {
  wallType: [
    ['Obvodové', WALL_TYPE_LIBRARY.filter(isExternal)],
    ['Vnitřní', WALL_TYPE_LIBRARY.filter((t) => !isExternal(t))],
  ],
  slabType: [
    ['Nosné desky', slabs('structure')],
    ['Základové desky', slabs('base')],
    ['Podlahy', slabs('floor')],
    ['Stropy podkroví', slabs('ceiling')],
    FLAT,
  ],
  roofType: [
    [
      'Šikmé střechy',
      ROOF_TYPE_LIBRARY.map((t) => ({
        ...t,
        layers: t.layers.map(([, thickness, fn]) => ({ thickness, function: fn })),
      })),
    ],
  ],
};

function create(s: Session, kind: LayerKind, params: object, close: () => void) {
  close();
  const r = s.run(`${kind}.create`, params);
  if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
  s.changed();
}

/** Prázdný typ: jedna nosná vrstva 200 mm (zdivo, jinak první materiál projektu). */
function blank(s: Session, kind: LayerKind) {
  const mats = Object.values(s.model.materials);
  const materialId = (mats.find((m) => m.category === 'Zdivo') ?? mats[0])?.id ?? '';
  const names = Object.values(typesOf(s.model, kind)).map((t) => t.name);
  return {
    name: uniqueName(names, 'Nový typ'),
    layers: [{ materialId, thickness: 200, function: 'core' }],
  };
}

function Tiles(p: { s: Session; kind: LayerKind; group: Group; close: () => void }) {
  const [title, list] = p.group;
  if (!list.length) return null;
  return (
    <section>
      <h5>{title}</h5>
      <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
        {list.map((t) => (
          <TileButton
            key={t.key}
            testid={`type-template-${t.key}`}
            label={t.name}
            title={`${t.name} – ${countText(t.layers.length)}, ${totalText(t.layers as never, false)}`}
            svg={thumb(t.layers, p.kind)}
            onClick={() => create(p.s, p.kind, { template: t.key }, p.close)}
          />
        ))}
      </div>
    </section>
  );
}

export function LayerTemplates({ s, kind, close }: { s: Session; kind: LayerKind; close: () => void }) {
  return (
    <>
      {GROUPS[kind].map((g) => (
        <Tiles key={g[0]} s={s} kind={kind} group={g} close={close} />
      ))}
      <section>
        <h5>Bez vzoru</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
          <TileButton
            testid="type-template-blank"
            label="jedna vrstva 200"
            svg={thumb([{ thickness: 200, function: 'core' }], kind)}
            onClick={() => create(s, kind, blank(s, kind), close)}
          />
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Vrstvy se pak mění vpravo.</p>
    </>
  );
}

/** „Ze vzoru…“ u ploché střechy. */
export function FlatRoofTemplates({ s, close }: { s: Session; close: () => void }) {
  return (
    <>
      <Tiles s={s} kind="slabType" group={FLAT} close={close} />
      <p>Klik založí nový typ ploché střechy podle vzoru a otevře ho; tenhle typ se nezmění.</p>
    </>
  );
}
