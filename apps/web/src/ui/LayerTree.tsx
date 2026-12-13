// Strom vrstev v panelu Vrstvy (navrh-hladiny-kategorie 4.5, etapa H1): kategorie → podkategorie, oko a zámek
// u každého řádku, ◐ = některé děti skryté (klik = vše vidět), rozbalení, hledání (shody i s rodiči),
// počet prvků (prázdné šedě), modrá tečka = místní úprava pohledu. Pod stromem oddíl Skupiny anotací.
// Rozbalení si pamatuje rozhraní, ne model. S `modes` (H1b, ?flags=h1b) místo oka přepínač o třech stavech
// Normální / Šedá / Skrytá (Revit V/G › Halftone).
import {
  layerChildren,
  modeOf,
  type DisplaySettings,
  type Id,
  type Layer,
  type LayerMode,
  type LayerState,
} from '@bim-light/core';
import { useState } from 'preact/hooks';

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

const MODES: readonly { mode: LayerMode; icon: string; title: string }[] = [
  { mode: 'normal', icon: '👁', title: 'Normální' },
  { mode: 'halftone', icon: '◑', title: 'Šedá – barva prolnutá s bílou, pero beze změny' },
  { mode: 'hidden', icon: '–', title: 'Skrytá' },
];

/** Přepínač o třech stavech (H1b); klik na Normální u ◐ (skryté podkategorie) ukáže i je. */
function ModeSwitch({ d, t, layer }: Pick<RowProps, 'd' | 't' | 'layer'>) {
  const cur = modeOf(t.state(layer.id));
  const below = descendants(d, layer.id);
  const mixed = cur !== 'hidden' && below.some((c) => modeOf(t.state(c.id)) !== 'normal');
  const pick = (mode: LayerMode) =>
    mode === 'normal' && cur === 'normal' && mixed
      ? t.setMany(Object.fromEntries([layer, ...below].map((l) => [l.id, { mode: 'normal' as const }])))
      : t.set(layer.id, { mode });
  return (
    <span
      class="layer-modes"
      data-testid="layer-modes"
      data-mode={cur}
      data-mixed={mixed ? 'true' : undefined}
    >
      {MODES.map((m) => (
        <button
          key={m.mode}
          data-testid={`layer-mode-${m.mode}`}
          class={cur === m.mode ? 'on' : 'off'}
          aria-pressed={cur === m.mode}
          title={
            m.mode === 'normal' && mixed ? 'Některé podkategorie šedé nebo skryté – vše normálně' : m.title
          }
          onClick={() => pick(m.mode)}
        >
          {m.mode === 'normal' && mixed && cur === 'normal' ? '◐' : m.icon}
        </button>
      ))}
    </span>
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
        {p.modes ? <ModeSwitch d={d} t={t} layer={layer} /> : <Eye d={d} t={t} layer={layer} />}
        <button
          data-testid="layer-lock"
          class={st.locked ? 'on' : 'off'}
          title={st.locked ? 'Zamčená – odemknout' : 'Odemčená – zamknout'}
          onClick={() => t.set(layer.id, { locked: !st.locked })}
        >
          {st.locked ? '🔒' : '🔓'}
        </button>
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

/** Strom vrstev; `withAnnotations` = oddíl Anotace a Skupiny anotací (ne ve 3D). */
export function LayerTree(p: {
  d: DisplaySettings;
  t: TreeTarget;
  query: string;
  withAnnotations: boolean;
  /** Přepínač Normální / Šedá / Skrytá místo oka (H1b, jen 2D pohledy). */
  modes?: boolean;
}) {
  const [, setTick] = useState(0);
  const rerender = () => setTick((x) => x + 1);
  const { d, t } = p;
  const shown = shownBySearch(d, p.query.trim().toLowerCase());
  const roots = layerChildren(d, null).filter(
    (l) => l.kind === 'category' && (p.withAnnotations || l.key !== 'ann'),
  );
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
      <ul class="layer-list" data-testid="layer-tree">
        {roots.map(row)}
      </ul>
      {groups.length > 0 && (!shown || groups.some((g) => shown.has(g.id))) && (
        <>
          <h3 class="layer-groups-head">Skupiny anotací</h3>
          <ul class="layer-list" data-testid="layer-groups">
            {groups.map(row)}
          </ul>
        </>
      )}
    </>
  );
}
