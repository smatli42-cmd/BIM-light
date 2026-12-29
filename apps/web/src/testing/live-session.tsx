// Dlouho otevřený program proti čerstvě otevřenému souboru: jedno sezení jde přes náhodné příkazy, Zpět a Znovu,
// druhé vzniká po každém kroku znovu z uloženého modelu. Okno 3D, kresby i panely obou se musí shodovat – jinak
// si program pamatuje zastaralý výsledek.
import { installPanelDom, panel } from './panel.tsx';
import type { Id, Model } from '@bim-light/core';
import { MeshLambertMaterial } from 'three';
import { allItems } from '../../../../packages/core/src/rules/items.ts';
import { pick, rng } from '../../../../packages/core/src/standards/fuzz.ts';
import type { Corpus } from '../../../../packages/core/src/testing/stress/corpus.ts';
import { nextStep, type Step } from '../../../../packages/core/src/testing/stress/run.ts';
import { sectionDrawing, viewDrawing } from '../render/drawings.ts';
import { selectIds } from '../session/groups.ts';
import { Session } from '../session/session.ts';
import { GpuScene } from '../view3d/gpu-scene.ts';
import { SceneCache } from '../view3d/scene-cache.ts';
import { firstView3d } from './scene-3d.ts';
import { drawList } from './scene-snapshot.ts';
import type { El } from './tiny-dom.ts';

installPanelDom();
const none = class {
  observe() {}
  disconnect() {}
};
Object.assign(globalThis, { MutationObserver: none, IntersectionObserver: none });
const { InfoBox } = await import('../ui/layout/InfoBox.tsx');
const { ContentLists } = await import('../ui/content-list/ContentLists.tsx');
const { LayersPanel } = await import('../ui/LayersPanel.tsx');
const { ProjectInfoPanel } = await import('../ui/project-info/ProjectInfoPanel.tsx');

type Look = readonly (readonly [name: string, lines: readonly string[]])[];

/** Značky, vlastnosti a texty jako řádky (bez čísel, která si komponenty přidělují při vzniku). */
function lines(n: El, out: string[] = [], depth = 0): string[] {
  const own = n.attributes
    .filter((a) => !/^(id|for|aria-labelledby|aria-controls|clip-path|mask)$/.test(a.name))
    .map((a) => `${a.name}=${a.value.replace(/url\(#[^)]*\)/g, 'url()')}`)
    .sort();
  const state = [n.value, n.checked, n.disabled, n.className].join('·');
  out.push(`${' '.repeat(depth)}${n.localName} ${own.join(' ')} ${state} ${n.data}`);
  for (const c of n.childNodes) lines(c, out, depth + 1);
  return out;
}

/** Program s oknem 3D a panely nad jedním modelem. */
class Program {
  readonly s: Session;
  private readonly scene = new SceneCache();
  private readonly gpu = new GpuScene(new MeshLambertMaterial());
  private readonly panels: readonly (readonly [string, ReturnType<typeof panel>])[];

  constructor(model: Model) {
    this.s = new Session(model);
    const { s } = this;
    this.panels = [
      ['panel vlastností', panel(() => <InfoBox s={s} />)],
      ['panel Obsah', panel(() => <ContentLists s={s} />)],
      ['panel Vrstvy', panel(() => <LayersPanel s={s} comboOnTop />)],
      ['panel Údaje', panel(() => <ProjectInfoPanel s={s} />)],
    ];
  }

  look(viewId: Id, chosen: readonly Id[]): Look {
    const { s } = this;
    s.viewId = viewId;
    selectIds(s, chosen);
    s.changed();
    const model = s.model;
    const view = firstView3d(model);
    const out: (readonly [string, readonly string[]])[] = [];
    if (view) {
      const input = { model, view, openCabinets: false, edited: null, grey: '#cccccc', reveal: null };
      const c = this.scene.build(input);
      this.gpu.setContent(c.solids, c.sheets, c.joints);
      out.push(['okno 3D', drawList(this.gpu)]);
    }
    out.push(['půdorys', viewDrawing(s, model, viewId).primitives.map((p) => JSON.stringify(p))]);
    const section = Object.keys(model.sections)[0];
    if (section)
      out.push(['řez', sectionDrawing(s, model, section).primitives.map((p) => JSON.stringify(p))]);
    for (const [name, p] of this.panels) {
      p.show();
      out.push([name, lines(p.root)]);
    }
    return out;
  }
}

/** První rozdíl obou programů. */
function compare(a: Look, b: Look): string | null {
  for (const [i, [name, now]] of a.entries()) {
    const want = b[i]?.[1] ?? [];
    const k = Array.from({ length: Math.max(now.length, want.length) }, (_, j) => j).find(
      (j) => now[j] !== want[j],
    );
    if (k !== undefined) return `${name}, řádek ${k}: ${now[k]?.slice(0, 220)} × ${want[k]?.slice(0, 220)}`;
  }
  return null;
}

export interface LiveRun {
  /** Kroky, které prošly. */
  readonly steps: readonly Step[];
  readonly problems: readonly string[];
}

/** Náhodné příkazy v žijícím programu; po každém i po Zpět a Znovu porovnání s čerstvě otevřeným souborem. */
export function liveSession(base: Model, corpus: Corpus, seed: number, moves: number): LiveRun {
  const r = rng(seed);
  const live = new Program(base);
  const steps: Step[] = [];
  const problems: string[] = [];
  const check = (when: string) => {
    const m = live.s.model;
    const viewId = pick(r, Object.keys(m.views));
    const chosen = r() < 0.8 ? [pick(r, allItems(m)).id] : [];
    const fresh = new Program(JSON.parse(JSON.stringify(m)) as Model);
    const d = compare(live.look(viewId, chosen), fresh.look(viewId, chosen));
    if (d) problems.push(`${when}: ${d}`);
  };
  check('na začátku');
  for (let n = 1; n <= moves && !problems.length; n++) {
    const s = nextStep(live.s.model, r, { base, corpus, seed, steps: moves }, n);
    if (!live.s.run(s.name, s.params).ok) continue;
    steps.push(s);
    check(`po ${s.name}`);
    if (!live.s.undo()) continue;
    check(`Zpět po ${s.name}`);
    live.s.redo();
    check(`Znovu po ${s.name}`);
  }
  return { steps, problems };
}
