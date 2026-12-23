// Zátěžová zkouška mezi projekty: kopie náhodného výběru do jiného projektu, šablona z projektu a nový projekt
// z ní, převzetí nastavení a zápis AI nanečisto. Každý výsledek musí být celistvý a po otevření stejný.
import { AiSession } from '../../ai-session/session.ts';
import { dropUnusedOutlines } from '../../cabinet/board-outline-block.ts';
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import { sequentialIds, type Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { allItems } from '../../rules/items.ts';
import { pick, rng, type Rng } from '../../standards/fuzz.ts';
import { projectFromTemplate } from '../../template/new-project.ts';
import { templateModel } from '../../template/strip.ts';
import { crash, freezer, integrityOf, sameData, soundness, type Problem } from './checks.ts';
import type { Step } from './run.ts';

const REGISTRY = createCoreRegistry();
const NONE: ReadonlySet<string> = new Set();
const half = (r: Rng) => r() < 0.5;

function sound(kind: string, before: ReadonlySet<string>, m: Model): Problem | null {
  const { problem: p } = soundness(before, m);
  return p && { ...p, kind: `${kind} – ${p.kind}` };
}

const editorOf = (m: Model) => new Editor(m, { registry: REGISTRY, newId: sequentialIds(3) });

/** Výběr z `from` (jako Ctrl+C, i přes text JSON) vložený na náhodné podlaží `to`. */
function paste(from: Model, to: Model, r: Rng): Problem | null {
  const all = allItems(from).map((i) => i.id);
  const share = pick(r, [0.05, 0.3, 1]);
  const ids: Id[] = all.filter(() => r() < share);
  const pack = editorOf(from).query('clipboard.pack', { ids });
  if (!pack.ok) return null;
  const target = editorOf(to);
  const point = half(r) ? { point: { x: 20000, y: -15000 } } : {};
  const params = {
    package: JSON.parse(JSON.stringify(pack.data)),
    storeyId: pick(r, Object.keys(to.storeys)),
  };
  const done = target.execute('clipboard.paste', { ...params, ...point });
  if (!done.ok)
    return /porušil by celistvost/.test(done.error.message)
      ? { kind: 'kopie do projektu', message: done.error.message }
      : null;
  return sound('kopie do projektu', integrityOf(to), target.model);
}

function template(from: Model, r: Rng): Problem | null {
  const parts = { storeys: half(r), views: half(r), elements: half(r) };
  // Opuštěné pracovní kresby obrysu dílce se při otevření zahazují schválně (board-outline-block.ts).
  const project = dropUnusedOutlines(templateModel(from, parts));
  const meta = { id: 'sablona', name: 'Zkouška', description: '', version: 1, savedAt: '' };
  const before = parts.elements ? integrityOf(from) : NONE;
  const bad = sound('šablona', before, project);
  return (
    bad ?? sound('nový ze šablony', before, projectFromTemplate({ ...meta, project }, sequentialIds(3), 'N'))
  );
}

function standards(from: Model, to: Model, r: Rng): Problem | null {
  const e = editorOf(to);
  const mode = pick(r, ['overwrite', 'new-only', 'keep-both'] as const);
  const source = { format: 'bim-light-project', ...(JSON.parse(JSON.stringify(from)) as object) };
  const done = e.execute('project.applyStandards', { source, mode });
  return done.ok ? sound('převzetí nastavení', integrityOf(to), e.model) : null;
}

/** Zápis nanečisto nesmí v živém programu změnit nic: model, Zpět ani Znovu. */
function dryRun(m: Model, steps: readonly Step[]): Problem | null {
  const editor = editorOf(m);
  const [a, b] = [steps.at(-1), steps.at(-2)];
  if (!a || !b) return null;
  editor.execute(b.name, b.params);
  editor.undo();
  const [history, redo, before] = [editor.history.length, editor.canRedo, editor.model];
  let events = 0;
  editor.subscribe(() => events++);
  const ai = new AiSession(m, { registry: REGISTRY, editor, newId: sequentialIds(3) });
  ai.call('command.run', { name: a.name, args: a.params, dryRun: true });
  if (editor.model !== before || !sameData(editor.model, before))
    return { kind: 'nanečisto', message: 'změnilo model' };
  if (editor.history.length !== history || editor.canRedo !== redo)
    return { kind: 'nanečisto', message: 'změnilo Zpět nebo Znovu' };
  return events ? { kind: 'nanečisto', message: 'ohlásilo změnu modelu' } : null;
}

/** Zkoušky mezi projekty nad koncovým modelem posloupnosti. */
export function crossProblems(m: Model, other: Model, steps: readonly Step[], seed: number): Problem[] {
  const freeze = freezer();
  freeze([m, other]);
  const r = rng(seed ^ 0x5bd1e995);
  const runs: readonly (readonly [string, () => Problem | null])[] = [
    ['kopie do projektu', () => paste(m, other, r)],
    ['kopie do projektu', () => paste(other, m, r)],
    ['šablona', () => template(m, r)],
    ['převzetí nastavení', () => standards(m, other, r)],
    ['nanečisto', () => dryRun(m, steps)],
  ];
  return runs.flatMap(([kind, run]) => {
    try {
      return run() ?? [];
    } catch (e) {
      return [crash(`${kind} – pád`, e)];
    }
  });
}
