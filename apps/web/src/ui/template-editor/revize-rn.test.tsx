// Editor šablony předmětu – rozepsané pole a klik v kresbě, visící rozepsaný vzorec (revize 2026-12-24 RN-61, RN-66, RN-67).
import { type CustomTemplate, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { pickPart, setTemplateUi, templateUi } from '../../session/template-editor.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
Object.assign(document, { querySelector: () => null });
// Prohlížeč: poli odebranému ze stránky pošle blur, když v něm byl kurzor.
const remove = El.prototype.removeChild;
El.prototype.removeChild = function (n: El) {
  const a = document.activeElement as unknown as El | null;
  const r = remove.call(this, n);
  if (a && n.contains(a)) {
    Object.assign(document, { activeElement: null });
    fire(a, 'blur');
  }
  return r;
};
const { TemplatePanel } = await import('./TemplatePanel.tsx');
const { TemplateStage } = await import('./TemplateStage.tsx');

function setup() {
  const s = new Session();
  const r = s.run('itemTemplate.new', {});
  const id = (r.ok ? r.created[0] : '') as Id;
  const p = s.run('itemTemplate.addPart', { id, kind: 'box' });
  const partId = String((p.ok ? (p.output as { partId?: string }) : {}).partId);
  const t = () => must(s.model.itemTemplates[id]) as CustomTemplate;
  Object.assign(templateUi(id), { part: null, draft: null, flex: false });
  const root = new El('div');
  const stage = new El('div');
  const draw = () => render(<TemplatePanel s={s} t={t()} />, root as never);
  act(draw);
  act(() => render(<TemplateStage s={s} t={t()} view="front" win={0} />, stage as never));
  /** Stisk na díl ve velké kresbě: překreslení proběhne v mikroúloze, teprve pak mousedown vezme kurzor. */
  const press = (data: string | null) => {
    fire(byId(stage, 'tpl-stage-front'), 'pointerdown', {
      button: 0,
      target: { getAttribute: () => data },
    });
    draw();
    const a = document.activeElement as unknown as El | null;
    if (a && root.contains(a)) {
      Object.assign(document, { activeElement: null });
      fire(a, 'blur');
    }
  };
  return { s, id, partId, t, root, draw, press };
}
/** Zaostří pole; `blur()` mu jako v prohlížeči pošle událost. */
const focus = (f: El) => {
  const blur = () => (Object.assign(document, { activeElement: null }), fire(f, 'blur'));
  Object.assign(document, { activeElement: Object.assign(f, { blur }) });
};

it('STAV-tvary-3d (revize 2026-12-24): klik na díl v kresbě s kurzorem v poli Největší mez míry nesmaže', () => {
  const x = setup();
  const p = must(x.t().params.find((q) => q.unit === 'mm'));
  x.s.run('itemTemplate.setParam', { id: x.id, key: p.key, max: 2000 });
  act(() => setTemplateUi(x.s, x.id, { open: 'measures', expanded: p.key }));
  act(x.draw);
  focus(byId(x.root, 'tpl-m-max'));
  x.press(x.partId);
  expect(templateUi(x.id).part).toBe(x.partId);
  expect(x.t().params.find((q) => q.key === p.key)?.max).toBe(2000);
});

it('STAV-tvary-3d (revize 2026-12-24): rozepsané Výchozí míry se po kliknutí do kresby zapíše', () => {
  const x = setup();
  const p = must(x.t().params.find((q) => q.unit === 'mm'));
  act(() => setTemplateUi(x.s, x.id, { open: 'measures', expanded: p.key }));
  act(x.draw);
  const f = byId(x.root, 'tpl-m-default');
  focus(f);
  f.value = '640';
  fire(f, 'input');
  x.press(x.partId);
  expect(x.t().params.find((q) => q.key === p.key)?.default).toBe(640);
});

it('STAV-tvary-3d (revize 2026-12-24): smazání vztahu nezahodí rozepsaný vzorec jiného vztahu', () => {
  const x = setup();
  x.s.run('itemTemplate.setRelation', { id: x.id, key: 'vztah', formula: 100 });
  x.s.run('itemTemplate.setRelation', { id: x.id, key: 'vztah_2', formula: 100 });
  act(() => setTemplateUi(x.s, x.id, { open: 'rules' }));
  act(x.draw);
  const f = byId(x.root, 'tpl-rel-vztah_2');
  f.value = 'neznama + 1';
  act(() => fire(f, 'input'));
  act(() => fire(f, 'blur'));
  expect(templateUi(x.id).draft?.path).toBe('derived.vztah_2');
  act(() => fire(byId(x.root, 'tpl-rel-vztah-remove'), 'click'));
  expect(templateUi(x.id).draft?.path).toBe('derived.vztah_2');
});

it('STAV-tvary-3d (revize 2026-12-24): zrušená podmínka dílu nenechá viset chybu vzorce', () => {
  const x = setup();
  x.s.run('itemTemplate.setFormula', { id: x.id, path: `parts.${x.partId}.when`, formula: '1' });
  act(() => pickPart(x.s, x.id, x.partId));
  act(() => setTemplateUi(x.s, x.id, { partOpen: new Set(['when']) }));
  act(x.draw);
  const f = byId(x.root, 'tpl-f-when');
  f.value = 'neznama';
  act(() => fire(f, 'input'));
  act(() => fire(f, 'blur'));
  expect(templateUi(x.id).draft).not.toBeNull();
  act(() => fire(byId(x.root, 'tpl-when-always'), 'click'));
  act(x.draw);
  expect(ids(x.root)).not.toContain('tpl-f-when');
  expect(templateUi(x.id).draft).toBeNull();
});

it('STAV-tvary-3d (revize 2026-12-24): přejmenovaný vztah nenechá viset chybu vzorce', () => {
  const x = setup();
  x.s.run('itemTemplate.setRelation', { id: x.id, key: 'vztah', formula: 100 });
  act(() => setTemplateUi(x.s, x.id, { open: 'rules' }));
  act(x.draw);
  const f = byId(x.root, 'tpl-rel-vztah');
  f.value = 'neznama';
  act(() => fire(f, 'input'));
  act(() => fire(f, 'blur'));
  const k = byId(x.root, 'tpl-rel-vztah-key');
  k.value = 'mezera';
  act(() => fire(k, 'blur'));
  act(x.draw);
  expect(x.t().derived?.map((d) => d.key)).toEqual(['mezera']);
  // Pole buď ukáže rozepsanou chybu dál, nebo chyba zmizí – ne „oprav vzorec“ bez pole.
  const path = templateUi(x.id).draft?.path;
  expect(path === undefined || path === 'derived.mezera').toBe(true);
});

it('STAV-tvary-3d (revize 2026-12-24): Umístit po chybném vzorci ukáže v poli novou polohu', () => {
  const x = setup();
  act(() => pickPart(x.s, x.id, x.partId));
  act(() => setTemplateUi(x.s, x.id, { partOpen: new Set(['pos']) }));
  act(x.draw);
  const f = byId(x.root, 'tpl-f-x');
  f.value = 'neznama';
  act(() => fire(f, 'input'));
  act(() => fire(f, 'blur'));
  const r = x.s.run('itemTemplate.placePart', { id: x.id, partId: x.partId, axis: 'x', mode: 'end' });
  expect(r.ok).toBe(true);
  act(x.draw);
  const stored = String(must(x.t().parts.find((p) => p.id === x.partId)).x);
  expect(byId(x.root, 'tpl-f-x').value).toBe(stored);
});
