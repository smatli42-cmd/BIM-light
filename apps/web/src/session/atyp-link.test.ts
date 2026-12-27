// Knihovna nábytku: „Vybrat ve výkresu“ vezme sestavu celou i se společnými díly (fronta-nalezu-2 A5b-2).
import { expect, it } from 'vitest';
import { selectCopies } from './atyp-link.ts';
import { Session } from './session.ts';

it('fronta-nalezu-2 A5b-2: Vybrat ve výkresu vybere u sestavy i společný sokl', () => {
  const s = new Session();
  const run = (name: string, params: unknown) => {
    const r = s.run(name, params);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  const memberIds = [0, 600].map(
    (x) =>
      run('cabinet.create', {
        storeyId: s.storeyId,
        point: { x, y: 0 },
        width: 600,
        height: 870,
        depth: 600,
        plinth: 100,
      })[0],
  );
  const [id] = run('assembly.create', { memberIds, name: 'Kuchyň' });
  run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth' });
  run('atypLibrary.save', { id, itemId: 'K', name: 'Kuchyň', version: 1 });
  selectCopies(s, 'K');
  expect([...s.selection.of('cabinetIds')].sort()).toEqual(Object.keys(s.model.cabinets).sort());
  expect(s.selection.of('cabinetIds').length).toBe(3);
});
