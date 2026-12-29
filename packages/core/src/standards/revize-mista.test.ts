// Místa šablon a převzetí nastavení, která do revize 2026-12-29 nehlídal žádný test (schválně vložená chyba prošla).
import { expect, it } from 'vitest';
import { peekTemplate } from '../template/file.ts';
import { fromTemplate, project, projectFile, roomWalls, templateFile, type Project } from './testing.ts';

const R = 'revize 2026-12-29 / šablony';

const styles = (p: Project) =>
  Object.values(p.model.display.styles)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((s) => s.name);

it(`${R}: šablona nese odstup pohledů kolem domu, smazané pohledy si nový projekt založí znovu`, () => {
  const src = project(1);
  roomWalls(src);
  src.run('elevation.create', { margin: 4321 });
  const views = Object.values(src.model.sections).map((s) => s.id);
  if (views[0]) src.run('section.delete', { sectionId: views[0] });
  const t = fromTemplate(templateFile(src), 2);
  expect(t.model.elevationsAround).toEqual({ margin: 4321, removed: [] });
});

it(`${R}: převzaté styly jsou v přepínači za styly projektu a mezi sebou v pořadí zdroje`, () => {
  const [src, t] = [project(1), project(2)];
  for (const name of ['Zeta', 'Alfa', 'Mý']) src.run('style.create', { name, preset: 'study' });
  t.run('style.create', { name: 'Můj styl', preset: 'study' });
  const before = styles(t);
  t.run('project.applyStandards', { source: templateFile(src), parts: { styles: true }, mode: 'new-only' });
  expect(styles(t)).toEqual([...before, 'Zeta', 'Alfa', 'Mý']);
});

it(`${R}: soubor projektu ani cizí soubor se v seznamu šablon neukáže`, () => {
  const p = project(1);
  expect(peekTemplate(JSON.stringify(templateFile(p)))?.name).toBe('Kancelář');
  expect(peekTemplate(JSON.stringify(projectFile(p)))).toBeNull();
  expect(peekTemplate(JSON.stringify({ ...(templateFile(p) as object), format: 'jiny' }))).toBeNull();
});
