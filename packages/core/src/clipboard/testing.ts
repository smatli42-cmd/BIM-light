// Pomocníci testů kopie mezi projekty: dva projekty s různou řadou id (jako dva soubory na disku).
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds, type Id, type IdGenerator } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import type { ClipPackage } from './types.ts';

export interface Project {
  readonly editor: Editor;
  readonly storeyId: Id;
  readonly model: Model;
  run(name: string, params: unknown): Id[];
  query<T>(name: string, params: unknown): T;
  /** Typ podle názvu v části modelu. */
  byName(part: 'wallTypes' | 'slabTypes' | 'coveringTypes' | 'materials', name: string): Id;
}

/** Projekt s vlastní řadou id (`prefix` 0–3 = jiný soubor; stejný prefix = stejná id jako jiný projekt). */
export function project(prefix: number, name = `Projekt ${prefix}`): Project {
  const newId = sequentialIds(prefix);
  return projectOf(createEmptyProject(newId, name), newId);
}

/** Projekt nad hotovým modelem (např. vzniklým ze šablony). */
export function projectOf(model: Model, newId: IdGenerator): Project {
  const editor = new Editor(model, { registry: createCoreRegistry(), newId });
  return {
    editor,
    storeyId: Object.keys(editor.model.storeys)[0] as Id,
    get model() {
      return editor.model;
    },
    run(n, params) {
      const r = editor.execute(n, params);
      if (!r.ok) throw new Error(`${n}: ${r.error.message}`);
      return [...r.created];
    },
    query<T>(n: string, params: unknown) {
      const r = editor.query(n, params);
      if (!r.ok) throw new Error(`${n}: ${r.error.message}`);
      return r.data as T;
    },
    byName(part, n) {
      const hit = Object.values(editor.model[part]).find((x) => x.name === n);
      if (!hit) throw new Error(`Nenalezeno: ${n}`);
      return hit.id;
    },
  };
}

/** Místnost 4000 × 3000 ze čtyř stěn Zdivo 300; vrací id stěn [spodní, pravá, horní, levá]. */
export function roomWalls(p: Project, at = vec(0, 0)): Id[] {
  const pts = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)].map((q) =>
    vec(q.x + at.x, q.y + at.y),
  );
  return p.run('wall.chain', {
    storeyId: p.storeyId,
    typeId: p.byName('wallTypes', 'Zdivo 300'),
    points: pts,
    closed: true,
  });
}

/** Balíček přes dotaz (jako Ctrl+C) a zpět přes JSON (jako schránka prohlížeče nebo soubor). */
export function pack(p: Project, params: Record<string, unknown>): ClipPackage {
  return JSON.parse(JSON.stringify(p.query<ClipPackage>('clipboard.pack', params))) as ClipPackage;
}

/** Chyby celistvosti modelu (prázdné = v pořádku). */
export const errors = (m: Model) => checkIntegrity(m, { errorsOnly: true }).map((i) => i.message);
