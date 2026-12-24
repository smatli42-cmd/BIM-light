// Příkaz: vložení výběru z jiného projektu (docs/STAV-kopie-mezi-projekty.md; Revit Copy / Paste mezi projekty,
// Archicad vložení z jiného souboru). Balíček nese prvky i jejich typy, skladby, materiály a šrafy (dotaz
// clipboard.pack); vloží se do podlaží `storeyId` s novými id jako jeden krok Zpět.
import { pastePackage } from '../../clipboard/paste.ts';
import { readClipPackage } from '../../clipboard/read.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { GroupCopyMode } from '../../group/regroup.ts';
import type { Id } from '../../ids/index.ts';
import { VECTOR3_SCHEMA } from '../beam/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { GROUPS_SCHEMA, vec3, type VectorIn } from './move-copy.ts';

export const CLIP_PACKAGE_SCHEMA: JsonSchema = {
  type: 'object',
  description:
    'balíček výběru z dotazu clipboard.pack (format „bim-light-vyber“; starší verze projde migrací)',
};

export interface ClipboardPasteParams {
  package: unknown;
  storeyId: Id;
  point?: Vec2;
  vector?: VectorIn;
  groups?: GroupCopyMode;
}

export const clipboardPaste = defineCommand<ClipboardPasteParams>({
  name: 'clipboard.paste',
  label: 'Vložit z jiného projektu',
  description:
    'Vloží výběr z jiného projektu (balíček z clipboard.pack, Ctrl+C v jiné kartě, soubor .bimmod) do podlaží ' +
    'storeyId. point = kam přijde základní bod výběru (střed obálky), vector = posun proti poloze ve zdroji; ' +
    'bez obou na stejné místo. Prvky dostanou nová id; výšky zůstanou vůči podlaží stejné jako u vložení na ' +
    'jiné podlaží. Typy, skladby, materiály a šrafy: stejná definice, která v projektu už je (stejný obsah ' +
    'a stejný název nebo původ v knihovně), se použije, jinak se přidá – při shodném názvu s jiným obsahem ' +
    'jako „Název (2)“. Okno bez stěny ani zábradlí bez schodiště balíček nevznikne. Vrací id kopií.',
  group: 'Úpravy',
  params: S.object(
    {
      package: CLIP_PACKAGE_SCHEMA,
      storeyId: S.id,
      point: S.point,
      vector: VECTOR3_SCHEMA,
      groups: GROUPS_SCHEMA,
    },
    ['package', 'storeyId'],
  ),
  examples: [
    { package: { format: 'bim-light-vyber' }, storeyId: 'STOREY_ID', point: { x: 2000, y: 1500 } },
    { package: { format: 'bim-light-vyber' }, storeyId: 'STOREY_ID' },
  ],
  run(model, p, ctx) {
    const pkg = readClipPackage(p.package);
    const v = p.point
      ? { x: p.point.x - pkg.base.x, y: p.point.y - pkg.base.y, z: 0 }
      : vec3(p.vector ?? { x: 0, y: 0 });
    const opts = { storeyId: p.storeyId, vector: v, ...(p.groups && { groups: p.groups }) };
    const r = pastePackage(model, pkg, opts, ctx);
    return { model: r.model, created: r.created, ...(r.notes && { notes: r.notes }) };
  },
});
