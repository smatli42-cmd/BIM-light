// Strom vrstev v panelu Vrstvy (navrh-hladiny-kategorie 4.5, etapa H1): kategorie → podkategorie, oko a zámek
// u každého řádku, ◐ = některé děti skryté (klik = vše vidět), rozbalení, hledání (shody i s rodiči),
// počet prvků (prázdné šedě), modrá tečka = místní úprava pohledu. Pod stromem oddíl Skupiny anotací.
// Rozbalení si pamatuje rozhraní, ne model. S `modes` (H1b, 2D pohledy) oko s nabídkou Normální / Šedá /
// Skrytá (Revit V/G › Halftone, LayerModeMenu.tsx) a tenké ikony bez rámečků.
import {
  HATCH_ROOT,
  layerChildren,
  modeOf,
  type DisplaySettings,
  type Id,
  type Layer,
  type LayerMode,
  type LayerState,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { LockIcon, ModeEye } from './LayerModeMenu.tsx';

/** Pohled (nebo kombinace), který strom řídí. */
export interface TreeTarget {
  state(layerId: Id): LayerState;
  set(layerId: Id, patch: { visible?: boolean; locked?: boolean; mode?: LayerMode }): void;
  setMany(states: Record<Id, { visible?: boolean; mode?: LayerMode }>): void;
  /** Vrstvy s místní úpravou pohledu (modrá tečka); prázdné v režimu úpravy kombinace. */
  local: ReadonlySet<Id>;
  counts: ReadonlyMap<Id, number> | null;
}

const open = new Set<Id>();

/** Synonyma pro hledání (hladina, tag, popiska, značka – 4.5). */
const SYNONYMS: Readonly<Record<string, string>> = { hladina: 'vrstv', tag: 'popis', popiska: 'popis' };

function descendants(d: DisplaySettings, id: Id): Layer[] {
  return layerChildren(d, id).flatMap((c) => [c, ...descendants(d, c.id)]);
}

/** Vrstvy, které hledání ukáže: shody, jejich rodiči i podkategorie (null = bez hledání). */
function shownBySearch(d: DisplaySettings, q: string): Set<Id> | null {
  if (!q) return null;
  const term = SYNONYMS[q] ?? q;
  const out = new Set<Id>();
  for (const l of Object.values(d.layers)) {
    if (!l.name.toLowerCase().includes(term)) continue;
    for (let x: Layer | undefined = l; x; x = x.parentId ? d.layers[x.parentId] : undefined) out.add(x.id);
    for (const c of descendants(d, l.id)) out.add(c.id);
  }
  return out;
}

interface RowProps {
  d: DisplaySettings;
  t: TreeTarget;
  layer: Layer;
  depth: number;
  shown: Set<Id> | null;
  rerender: () => void;
  modes: boolean;
}

function Eye({ d, t, layer }: Pick<RowProps, 'd' | 't' | 'layer'>) {
  const st = t.state(layer.id);
  const below = descendants(d, layer.id);
  const mixed = st.visible && below.some((c) => !t.state(c.id).visible);
  const showAll = () =>
    t.setMany(Object.fromEntries([layer, ...below].map((l) => [l.id, { visible: true }])));
  return (
    <button
      data-testid="layer-eye"
      class={st.visible ? 'on' : 'off'}
      data-mixed={mixed ? 'true' : undefined}
      title={
        mixed
          ? 'Některé podkategorie skryté – zobrazit vše'
          : st.visible
            ? 'Viditelná – skrýt'
            : 'Skrytá – zobrazit'
      }
      onClick={() => (mixed ? showAll() : t.set(layer.id, { visible: !st.visible }))}
    >
      {mixed ? '◐' : st.visible ? '👁' : '–'}
    </button>
  );
}

/** Uzel Šrafy a jeho podkategorie (H1c): stav platí pro šrafy prvků, ne pro prvky. */
const isHatchLayer = (l: Layer) => l.key === HATCH_ROOT || l.key?.startsWith(`${HATCH_ROOT}.`) === true;

/** Zámek řádku; šrafy nejsou prvky – nejdou vybrat, zámek by neměl účinek (H1c). */
function Lock(p: { layer: Layer; t: TreeTarget; locked: boolean; modes: boolean }) {
  if (isHatchLayer(p.layer)) return <span class="layer-lock-none" />;
  return (
    <button
      data-testid="layer-lock"
      class={p.locked ? 'on' : 'off'}
      title={p.locked ? 'Zamčená – odemknout' : 'Odemčená – zamknout'}
      onClick={() => p.t.set(p.layer.id, { locked: !p.locked })}
    >
      {p.modes ? <LockIcon locked={p.locked} /> : p.locked ? '🔒' : '🔓'}
    </button>
  );
}

function Row(p: RowProps) {
  const { d, t, layer, shown } = p;
  if (shown && !shown.has(layer.id)) return null;
  const st = t.state(layer.id);
  const kids = layerChildren(d, layer.id);
  const expanded = shown ? true : open.has(layer.id);
  const toggle = () => {
    if (!open.delete(layer.id)) open.add(layer.id);
    p.rerender();
  };
  const count = layer.kind === 'category' ? t.counts?.get(layer.id) : undefined;
  return (
    <>
      <li
        class={`layer-item${count === 0 ? ' layer-empty' : ''}`}
        data-mode={p.modes ? modeOf(st) : undefined}
        data-testid={`layer-${layer.name}`}
        style={{ paddingLeft: `${p.depth * 1.1}rem` }}
      >
        {kids.length ? (
          <button class="layer-expand" data-testid="layer-expand" aria-expanded={expanded} onClick={toggle}>
            {expanded ? '▾' : '▸'}
          </button>
        ) : (
          <span class="layer-expand" />
        )}
        {p.modes ? (
          <ModeEye layer={layer} below={descendants(d, layer.id)} {...t} />
        ) : (
          <Eye d={d} t={t} layer={layer} />
        )}
        <Lock layer={layer} t={t} locked={st.locked} modes={p.modes} />
        <span class="layer-name">{layer.name}</span>
        {t.local.has(layer.id) && (
          <span class="layer-local" data-testid="layer-local" title="Upraveno jen v tomto pohledu" />
        )}
        {count !== undefined && <span class="layer-count">({count})</span>}
      </li>
      {expanded && kids.map((c) => <Row key={c.id} {...p} layer={c} depth={p.depth + 1} />)}
    </>
  );
}

/** Kořeny stromu: bez Anotací ve 3D, bez Šraf bez přepínače a ve 3D. */
const treeRoots = (d: DisplaySettings, annotations: boolean, hatches: boolean) =>
  layerChildren(d, null).filter(
    (l) => l.kind === 'category' && (annotations || l.key !== 'ann') && (hatches || !isHatchLayer(l)),
  );

/**
 * Strom vrstev; `withAnnotations` = oddíl Anotace a Skupiny anotací (ne ve 3D); `hatches` = kořen Šrafy
 * (přepínač ?flags=srafy, jen 2D – 3D má povrchové šrafy jako volbu pohledu).
 */
export function LayerTree(p: {
  d: DisplaySettings;
  t: TreeTarget;
  query: string;
  withAnnotations: boolean;
  hatches?: boolean;
  /** Přepínač Normální / Šedá / Skrytá místo oka (H1b, jen 2D pohledy). */
  modes?: boolean;
}) {
  const [, setTick] = useState(0);
  const rerender = () => setTick((x) => x + 1);
  const { d, t } = p;
  const shown = shownBySearch(d, p.query.trim().toLowerCase());
  const roots = treeRoots(d, p.withAnnotations, !!p.hatches);
  const groups = p.withAnnotations ? layerChildren(d, null).filter((l) => l.kind === 'annotation') : [];
  const row = (l: Layer) => (
    <Row key={l.id} d={d} t={t} layer={l} depth={0} shown={shown} rerender={rerender} modes={!!p.modes} />
  );
  const setAll = (on: boolean) => {
    for (const l of Object.values(d.layers))
      if (!layerChildren(d, l.id).length) continue;
      else if (on) open.add(l.id);
      else open.delete(l.id);
    rerender();
  };
  return (
    <>
      <div class="layer-tree-tools">
        <button data-testid="layers-expand-all" onClick={() => setAll(true)}>
          Rozbalit vše
        </button>
        <button data-testid="layers-collapse-all" onClick={() => setAll(false)}>
          Sbalit
        </button>
      </div>
      <ul class={`layer-list${p.modes ? ' layer-thin' : ''}`} data-testid="layer-tree">
        {roots.map(row)}
      </ul>
      {groups.length > 0 && (!shown || groups.some((g) => shown.has(g.id))) && (
        <>
          <h3 class="layer-groups-head">Skupiny anotací</h3>
          <ul class={`layer-list${p.modes ? ' layer-thin' : ''}`} data-testid="layer-groups">
            {groups.map(row)}
          </ul>
        </>
      )}
    </>
  );
}
