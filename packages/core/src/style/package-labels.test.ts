// Typy popisek v balíčku zobrazení (docs/navrh-editor-popisek.md, P4/4).
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { defaultLabelType, labelTypesFor } from '../label/registry.ts';
import { fixture } from '../testing/fixture.ts';
import { exportDisplayPackage } from './package.ts';

const P = 'navrh-editor-popisek P4/4';
type F = ReturnType<typeof fixture>;
const names = (f: F) => labelTypesFor(f.model.display, 'wall').map((t) => t.name);

function source() {
  const f = fixture();
  const [own] = f.run('labelType.create', { target: 'wall', name: 'Tloušťka', rows: ['{Tloušťka}'] }) as [Id];
  f.run('labelType.setDefault', { typeId: own });
  f.run('labelType.update', { typeId: 'label-wall-mark', size: 8 });
  return exportDisplayPackage(f.model.display);
}

describe(`${P}: balíček zobrazení`, () => {
  it(`${P}: nahradit přepíše typ stejného názvu, přidá nový a převezme výchozí`, () => {
    const f = fixture();
    f.run('display.import', { json: source(), mode: 'replace' });
    expect(names(f)).toEqual(['Značka typu', 'Tloušťka']);
    expect(f.model.display.labelTypes?.['label-wall-mark']?.size.mm).toBe(8);
    expect(defaultLabelType(f.model.display, 'wall').name).toBe('Tloušťka');
  });

  it(`${P}: ponechat obě přidá jen jiný typ jako „(2)“, stejný nezdvojí a výchozí nechá`, () => {
    const f = fixture();
    f.run('display.import', { json: source(), mode: 'keep-both' });
    expect(names(f)).toEqual(['Značka typu', 'Značka typu (2)', 'Tloušťka']);
    expect(defaultLabelType(f.model.display, 'wall').name).toBe('Značka typu');
    expect(labelTypesFor(f.model.display, 'furniture')).toHaveLength(3);
  });

  it(`${P}: vadný typ popisky v souboru se odmítne a nic nezmění`, () => {
    const f = fixture();
    const data = JSON.parse(source()) as { labelTypes: Record<string, { size: unknown }> };
    data.labelTypes['label-wall-mark']!.size = 'velká';
    const before = f.model;
    const r = f.editor.execute('display.import', { json: JSON.stringify(data), mode: 'replace' });
    expect(r.ok).toBe(false);
    expect(f.model).toBe(before);
  });
});
