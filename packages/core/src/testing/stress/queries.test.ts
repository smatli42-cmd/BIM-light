// Každý dotaz registru s náhodnými, i nesmyslnými parametry: odpověď, nebo řádné odmítnutí, nikdy pád.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import { sequentialIds } from '../../ids/index.ts';
import { kindsScene } from '../kinds-scene.ts';
import { randomParams } from './params.ts';
import { rng } from '../../standards/fuzz.ts';

describe('revize 2026-12-24 / RD-2: dotaz na neexistující nebo nevhodný prvek se odmítne, nespadne', () => {
  const registry = createCoreRegistry();
  const { model } = kindsScene();
  const ed = new Editor(model, { registry, newId: sequentialIds() });

  it('RD-2: žádný dotaz s náhodnými parametry nevyhodí výjimku', () => {
    const crashes = new Set<string>();
    for (const q of registry.listQueries())
      for (let seed = 1; seed <= 12; seed++)
        try {
          ed.query(q.name, randomParams(model, q.name, q.params, rng(seed)));
        } catch (e) {
          crashes.add(`${q.name}: ${(e as Error).message}`);
        }
    expect([...crashes]).toEqual([]);
  });
});
