// Starší soubor šablony předmětu projde převody projektu (docs/postup-ci-prepinace.md 8). Krok převodu se tu
// napodobí: skutečné kroky dosud šablony neměnily.
import { describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION } from '../model/types.ts';
import { readTemplateFile, TEMPLATE_FILE_FORMAT } from './file.ts';

const T = 'postup-ci-prepinace 8 / převod šablony předmětu';
const { steps } = vi.hoisted(() => ({
  steps: {} as Record<number, (d: Record<string, unknown>) => unknown>,
}));
vi.mock('../persistence/migrations.ts', () => ({ PROJECT_MIGRATIONS: steps }));

type Templates = Record<string, Record<string, unknown>>;
const file = (version: number, extra: object = {}) =>
  JSON.stringify({
    format: TEMPLATE_FILE_FORMAT,
    version,
    template: { name: 'Stolek', params: [], roles: [], parts: [], ...extra },
    profiles: [{ id: 'p', name: 'Jekl', shape: { kind: 'param', form: 'round', dims: { d: 20 } } }],
  });

describe(T, () => {
  it(`${T}: pole přejmenované krokem převodu se načte pod novým názvem, profily zůstanou`, () => {
    steps[SCHEMA_VERSION - 1] = (d) => {
      const templates = Object.entries(d['itemTemplates'] as Templates);
      const rename = ({ popis, ...t }: Record<string, unknown>) => ({ ...t, description: popis });
      return { ...d, itemTemplates: Object.fromEntries(templates.map(([id, t]) => [id, rename(t)])) };
    };
    const r = readTemplateFile(file(SCHEMA_VERSION - 1, { popis: 'Dub' }));
    if (!r.ok) throw new Error(r.error);
    expect(r.value.template).toEqual({
      name: 'Stolek',
      params: [],
      roles: [],
      parts: [],
      description: 'Dub',
    });
    expect(r.value.profiles).toHaveLength(1);
    // Dnešní soubor převodem neprochází a neznámé pole dál odmítne.
    expect(readTemplateFile(file(SCHEMA_VERSION, { popis: 'Dub' })).ok).toBe(false);
  });

  it(`${T}: pád převodu je srozumitelná chyba`, () => {
    steps[SCHEMA_VERSION - 1] = () => {
      throw new Error('krok');
    };
    const r = readTemplateFile(file(SCHEMA_VERSION - 1));
    expect(!r.ok && r.error).toContain('Převod šablony na novou verzi selhal (krok)');
  });
});
