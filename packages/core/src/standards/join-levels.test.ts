// Převzít nastavení – priority spojování (návrh šablon a pohledů 5.1, závislosti): úrovně se slučují podle
// názvu, takže materiál musí po převzetí ukazovat na úroveň stejného NÁZVU, ne stejného id (nález kontroly SP4).
import { describe, expect, it } from 'vitest';
import type { Model } from '../model/types.ts';
import { errors, fromTemplate, project, templateFile } from './testing.ts';

const material = (m: Model, name: string) => {
  const hit = Object.values(m.materials).find((x) => x.name === name);
  if (!hit) throw new Error(`Chybí materiál ${name}`);
  return hit;
};
const levelName = (m: Model, id: string | null | undefined) =>
  m.joinPriorities.levels.find((l) => l.id === id)?.name;

describe('navrh-sablony-pohledy / část 5.1: priority spojování při převzetí', () => {
  it('navrh-sablony-pohledy / část 5.1: materiál ukazuje na úroveň stejného názvu, i když projekt úroveň s tím id přejmenoval', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    const level = tpl.model.joinPriorities.levels[1];
    if (!level) throw new Error('Šablona nemá úrovně priorit');
    // Šablona (verze 2) zařadí materiál do úrovně; projekt mezitím úroveň se stejným id přejmenoval.
    tpl.run('material.setJoinLevel', {
      materialIds: [material(tpl.model, 'Cihly plné').id],
      levelId: level.id,
    });
    p.run('material.renamePriorityLevel', { levelId: level.id, name: 'Moje úroveň' });
    p.run('project.applyStandards', {
      source: templateFile(tpl, 'TPL', 2),
      parts: { materials: ['Cihly plné'], globals: true },
      modes: { materials: 'overwrite' },
    });
    const got = material(p.model, 'Cihly plné');
    expect(levelName(p.model, got.joinLevelId)).toBe(level.name);
    expect(p.model.joinPriorities.levels.map((l) => l.name)).toContain('Moje úroveň');
    expect(errors(p.model)).toEqual([]);
    // Bez části s prioritami zůstává id úrovně (táž úroveň, jen přejmenovaná v projektu).
    const q = fromTemplate(templateFile(project(1)), 3);
    q.run('material.renamePriorityLevel', { levelId: level.id, name: 'Moje úroveň' });
    q.run('project.applyStandards', {
      source: templateFile(tpl, 'TPL', 2),
      parts: { materials: ['Cihly plné'] },
      modes: { materials: 'overwrite' },
    });
    expect(material(q.model, 'Cihly plné').joinLevelId).toBe(level.id);
  });
});
