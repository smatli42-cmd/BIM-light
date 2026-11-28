// Migrace projektu 45 → 46 (rozhodnutí uživatele 2026-11-28): výškové kóty samostatně ve Studii i v Projektu
// jako délkové kóty. Kóta v půdorysu ze společné skupiny „Výškové kóty“ přejde do skupiny, kterou by dostala
// nová kóta (aktivní / výchozí skupina anotací prvního pohledu svého podlaží); kóta v řezu do skupiny Řezy
// a pohledy (jako délková kóta v řezu). Prázdná skupina „Výškové kóty“ se smaže; když na ni ještě něco
// odkazuje (uživatel do ní dal jiné anotace), zůstane.
import { LEVEL_LAYER, SECTION_LAYER } from '../style/presets/defaults.ts';
import type { DisplaySettings } from '../style/types.ts';

type Obj = Record<string, unknown>;
type Dims = Record<string, Obj>;
type ViewLike = { storeyId?: string; styleId?: string; activeAnnotationLayerId?: string | null };

const OLD = LEVEL_LAYER.id;

/** Skupina, do které by šla nová výšková kóta v půdorysu podlaží (první pohled podlaží). */
function planLayer(data: Obj, display: DisplaySettings, storeyId: unknown): string | undefined {
  const views = Object.values((data['views'] ?? {}) as Record<string, ViewLike>);
  const view = views.find((v) => v.storeyId === storeyId);
  if (!view) return undefined;
  const active = view.activeAnnotationLayerId;
  if (active && active !== OLD) return active;
  const layer = display.styles[view.styleId ?? '']?.defaultAnnotationLayerId;
  return layer && layer !== OLD ? layer : undefined;
}

const remap = (dims: unknown, to: (d: Obj) => string | undefined): Dims =>
  Object.fromEntries(
    Object.entries((dims ?? {}) as Dims).map(([id, d]) => {
      const layer = d['annotationLayerId'] === OLD ? to(d) : undefined;
      return [id, layer ? { ...d, annotationLayerId: layer } : d];
    }),
  );

/** Aktivní skupina pohledu = stará skupina → výchozí skupina stylu (null). */
const views = (v: unknown) =>
  Object.fromEntries(
    Object.entries((v ?? {}) as Record<string, ViewLike>).map(([id, view]) => [
      id,
      view.activeAnnotationLayerId === OLD ? { ...view, activeAnnotationLayerId: null } : view,
    ]),
  );

function withoutLayer(d: DisplaySettings): DisplaySettings {
  const { [OLD]: _gone, ...layers } = d.layers;
  const layerCombinations = Object.fromEntries(
    Object.entries(d.layerCombinations).map(([id, c]) => {
      const { [OLD]: _state, ...states } = c.states;
      return [id, { ...c, states }];
    }),
  );
  return { ...d, layers, layerCombinations };
}

export function projectV45toV46(data: Obj): Obj {
  const display = data['display'] as DisplaySettings | undefined;
  if (!display?.layers[OLD]) return data;
  const section = display.layers[SECTION_LAYER.id] ? SECTION_LAYER.id : undefined;
  const out: Obj = {
    ...data,
    views: views(data['views']),
    levelDims: remap(data['levelDims'], () => section),
    planLevelDims: remap(data['planLevelDims'], (d) => planLayer(data, display, d['storeyId'])),
  };
  const { display: _d, ...rest } = out;
  const used = JSON.stringify(rest).includes(`"${OLD}"`);
  const styleUses = Object.values(display.styles).some((s) => s.defaultAnnotationLayerId === OLD);
  return used || styleUses ? out : { ...out, display: withoutLayer(display) };
}
