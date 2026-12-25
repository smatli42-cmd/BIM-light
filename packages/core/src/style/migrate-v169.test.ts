// navrh-nastaveni-zobrazeni / NZ6: styl s dřívějším nastavením kót a razítka se otevře a pole zmizí (bez převodu).
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { parseProject, serializeProject } from '../persistence/index.ts';
import { exportDisplayPackage, parseDisplayPackage } from './package.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ6';
const model = createEmptyProject(sequentialIds(), 'Starší');
const OLD = {
  labels: { roomName: true },
  dimension: { marker: 'dot' },
  roomStamp: ['name'],
  drawingFont: 'Arial',
};

type Styles = { styles: Record<string, object> };
const withOld = (d: Styles) => {
  for (const s of Object.values(d.styles)) Object.assign(s, OLD);
};
/** Názvy polí všech stylů. */
const fields = (d: { styles: object }) => Object.values(d.styles).flatMap((s: object) => Object.keys(s));

it(`${N}: balíček zobrazení verze 17 s nastavením kót se načte, dřívější pole zmizí`, () => {
  const data = JSON.parse(exportDisplayPackage(model.display)) as Styles;
  withOld(data);
  const r = parseDisplayPackage(JSON.stringify({ ...data, schemaVersion: 17 }));
  if (!r.ok) throw new Error(r.errors.join('; '));
  for (const k of Object.keys(OLD)) expect(fields(r.settings)).not.toContain(k);
});

it(`${N}: projekt verze 169 s nastavením kót ve stylu se otevře`, () => {
  const data = JSON.parse(serializeProject(model)) as { model?: { display: Styles }; display: Styles };
  withOld((data.model ?? data).display);
  const r = parseProject(JSON.stringify({ ...data, schemaVersion: 169 }));
  if (!r.ok) throw new Error(r.error);
  for (const k of Object.keys(OLD)) expect(fields(r.model.display)).not.toContain(k);
});
