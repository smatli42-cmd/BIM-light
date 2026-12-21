// navrh-skupina-sestava 3.5 (S2): smazání skupiny se sestavou, kopie na jiné podlaží, propis do propojené
// kopie s vyloučeným prvkem.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

const N = 'navrh-skupina-sestava 3.5';
const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

interface Asm {
  id: string;
  storeyId: string;
  memberIds: string[];
}
interface Grp {
  id: string;
  storeyId: string;
  memberIds: string[];
  excluded: string[];
}
interface Cab {
  id: string;
  storeyId: string;
  elevation: number;
}

/** Skupina „stěna + sestava dvou skříní s deskou“. */
function scene() {
  const c = start();
  const cab = (x: number) =>
    must(c.ai.call<string[]>('cabinet.create', { storeyId: c.storeyId, ...BOX, point: { x, y: 0 } })[0]);
  const pieces = [cab(0), cab(600)];
  const a = must(c.ai.call<string[]>('assembly.create', { memberIds: pieces, name: 'Linka' })[0]);
  c.ai.call('worktop.create', { cabinetIds: pieces, mark: 'PD1' });
  const [w] = c.ai.call<string[]>('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.typeId,
    points: [
      { x: 0, y: 1500 },
      { x: 3000, y: 1500 },
    ],
  });
  const g = must(c.ai.call<string[]>('group.create', { memberIds: [w, a], name: 'Kuchyň' })[0]);
  const asm = () => c.ai.call<Asm[]>('assembly.list');
  const groups = () => c.ai.call<Grp[]>('group.list');
  const cabs = () => c.ai.call<Cab[]>('cabinet.list');
  return { c, pieces, a, g, asm, groups, cabs };
}

describe(`${N}: sestava ve skupině – smazání, podlaží, vyloučený prvek`, () => {
  it(`${N}: smazání skupiny smaže i sestavu, kusy, desku a typ skupiny`, () => {
    const { c, g, asm, groups, cabs } = scene();
    c.ai.call('group.delete', { groupIds: [g] });
    expect(groups()).toEqual([]);
    expect(asm()).toEqual([]);
    expect(cabs()).toEqual([]);
    expect(c.ai.call<unknown[]>('worktop.list')).toEqual([]);
    expect(c.ai.call('model.integrity')).toMatchObject({ errors: 0 });
  });

  it(`${N}: kopie skupiny na jiné podlaží dá sestavu i kusy tomuto podlaží, originál zůstane`, () => {
    const { c, a, g, asm, cabs } = scene();
    const [s2] = c.ai.call<string[]>('storey.create', { name: '2NP', elevation: 3000, height: 3000 });
    c.ai.call('group.copyToStoreys', { groupId: g, storeyIds: [s2] });
    const list = asm();
    expect(list).toHaveLength(2);
    expect(list.find((x) => x.id === a)?.storeyId).toBe(c.storeyId);
    const copy = must(list.find((x) => x.id !== a));
    expect(copy.storeyId).toBe(s2);
    const storeys = copy.memberIds.map((id) => cabs().find((x) => x.id === id)?.storeyId);
    expect(storeys).toEqual([s2, s2]);
    expect(c.ai.call('model.integrity')).toMatchObject({ errors: 0 });
  });

  // fronta S2-3: po propisu odkazuje skupina kopie na sestavu, která v modelu není (group/follow.ts). Až se
  // opraví, `.fails` smazat.
  it.fails(`fronta S2-3 – ${N}: propis do propojené kopie nechá vyloučený tentýž kus sestavy`, () => {
    const { c, pieces, a, g, asm, groups, cabs } = scene();
    c.ai.call('group.copy', { groupId: g, vector: { x: 0, y: 4000 }, count: 1, linked: true });
    const copy = () => must(groups().find((x) => x.id !== g));
    const copyAsm = () => must(asm().find((x) => x.id !== a));
    const second = must(copyAsm().memberIds[1]);
    c.ai.call('group.exclude', { groupId: copy().id, memberIds: [second] });
    expect(copy().excluded).toEqual([second]);
    c.ai.call('cabinet.update', { cabinetId: must(pieces[0]), elevation: 50 });
    // Propis kopii postaví znovu (nová id); vyloučený zůstane druhý kus sestavy.
    expect(copy().excluded).toEqual([must(copyAsm().memberIds[1])]);
    expect(cabs().find((x) => x.id === copyAsm().memberIds[0])?.elevation).toBe(50);
    expect(groups().find((x) => x.id === g)?.excluded).toEqual([]);
    expect(c.ai.call('model.integrity')).toMatchObject({ errors: 0 });
  });
});
