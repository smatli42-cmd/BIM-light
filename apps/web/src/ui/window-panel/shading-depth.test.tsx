// Nabídka hloubky kastlíku v sekci Stínění: okno, kam se výchozí kastlík nevejde (scéna zaluzie se slabší izolací).
import { buildSample, findSample, sequentialIds, type Opening, type Sample } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { shadingSection } = await import('./ShadingSection.tsx');

const T = 'nálezy z praxe 1. 1. 2027 / žaluzie';
const textOf = (n: El): string => `${n.data ?? ''}${n.childNodes.map((c) => textOf(c as El)).join('')}`;

it(`${T}: panel řekne nejbližší hloubku i zbylou izolaci a tlačítko ji nastaví`, () => {
  const s = new Session(buildSample(findSample('zaluzie') as Sample, sequentialIds()));
  const plain = Object.values(s.model.openings).filter(
    (o) => !o.fill?.shading && s.model.windowTypes[o.fill?.typeId ?? '']?.name === 'Okno 1500 × 1500',
  );
  const id = must(plain[0]?.id);
  const op = (): Opening => must(s.model.openings[id]);
  const wall = must(s.model.elements[op().hostId]);
  const typeId = (wall as { typeId: string }).typeId;
  const layerIndex = must(s.model.wallTypes[typeId]?.bands[0]).layers.findIndex((l) => l.thickness === 160);
  expect(s.run('wallType.updateLayer', { typeId, layerIndex, thickness: 80 }).ok).toBe(true);

  const root = new El('div');
  act(() => render(shadingSection(s, [op()]).body, root as never));
  const note = textOf(must(byId(root, 'shading-before')));
  expect(note).toMatch(/nevejde: vejde se hloubka 120 mm a za kastlíkem zbude jen 0 mm izolace/);
  expect(byId(root, 'shading-exposed')).toBeTruthy();
  act(() => fire(must(byId(root, 'shading-depth')), 'click'));
  expect(op().fill?.shading).toEqual({ kind: 'Z-90', boxDepth: 120 });
});
