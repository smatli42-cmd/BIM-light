// Spotřebiče v kresbách editoru sestavy (připomínky koordinátora k náhledu linky 27. 12. 2026): ve 3D jsou všechny, myčka se
// v čele pozná značkou sklopení a čárkovaným tělem.
import type { FurnitureAssembly, Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { asmRig } from '../../testing/asm-rig.tsx';
import { El, installDom, must } from '../../testing/tiny-dom.ts';
import { cabinetElevation } from '../cabinet-panel/elevation.ts';

installDom();
const { assemblySolids } = await import('./AssemblyEditor3D.tsx');
const { applianceParts, AppliancePics } = await import('./appliance-pics.tsx');
const N = 'připomínka koordinátora 27. 12. 2026';
const IN_SLOT = [
  'oven',
  'microwave',
  'compactOven',
  'dishwasher',
  'fridge',
  'coffeeMachine',
  'warmingDrawer',
];

const rig = () => asmRig(() => <i />);
type Rig = ReturnType<typeof rig>;
const put = (r: Rig, template: string, cabinetId: Id) => {
  const res = r.s.run('item.place', { template, mount: { kind: 'slot', cabinetId } });
  return (res.ok ? res.created[0] : '') as Id;
};
const ids3d = (r: Rig, open = false) =>
  new Set(assemblySolids(r.s.model, r.a() as FurnitureAssembly, open).map((x) => x.elementId));

const classes = (n: El): unknown[] => [n.getAttribute('class'), ...n.childNodes.flatMap(classes)];

describe(`${N}: spotřebiče v kresbách editoru sestavy`, () => {
  it.each(IN_SLOT)(`${N} / 1: %s je vidět ve 3D editoru, zavřená i otevřená dvířka`, (template) => {
    const r = rig();
    const id = put(r, template, r.lower[0] as Id);
    expect(id).toBeTruthy();
    expect(ids3d(r).has(id)).toBe(true);
    expect(ids3d(r, true).has(id)).toBe(true);
  });

  it(`${N} / 1: varná deska na pracovní desce je ve 3D editoru také`, () => {
    const r = rig();
    const hob = r.hob().id;
    expect(ids3d(r).has(hob)).toBe(true);
  });

  it(`${N} / 3: čelo myčky má značku sklopení dolů, tělo je za ním čárkovaně`, () => {
    const r = rig();
    const c = r.lower[0] as Id;
    put(r, 'dishwasher', c);
    const m = r.s.model;
    expect(cabinetElevation(m, must(m.cabinets[c])).fronts).toMatchObject([
      { hinge: 'bottom', appliance: true },
    ]);
    expect(applianceParts(m, r.a()).every((x) => x.covered)).toBe(true);
    const html = (full: boolean) => {
      const root = new El('div');
      const at = { x: 0, y: 0, k: 0.1 };
      act(() =>
        render(<AppliancePics m={m} a={r.a()} at={at} kind="front" cut={null} full={full} />, root as never),
      );
      return classes(root).filter((x) => x === 'd-hid').length;
    };
    expect(html(true)).toBeGreaterThan(0);
    expect(html(false)).toBe(0);
  });
});
