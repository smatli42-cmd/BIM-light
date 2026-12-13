// Dotazy razítek (návrh výkresových listů 3.9, V3): seznam razítek (vestavěná + vlastní, rozměr, kolik výkresů
// je používá) a pole do textů razítka po skupinách s hodnotou z projektu.
import { S } from '../commands/schema.ts';
import { shapeVertices } from '../drafting/transform.ts';
import type { Model } from '../model/types.ts';
import { fieldCatalog, fieldValue, keysToLabels } from '../sheet/field-text.ts';
import { blockDimValue, validBlockDims } from '../sheet/block-dims.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { titleBlockChoices, titleBlockLogo, titleBlockOffset, titleBlockSize } from '../sheet/title-block.ts';
import { defineQuery } from './types.ts';

const used = (m: Model, id: string) => Object.values(m.sheets).filter((s) => s.titleBlockId === id).length;

export const titleBlockList = defineQuery<{ titleBlockId?: string }, unknown>({
  name: 'titleBlock.list',
  label: 'Razítka',
  description:
    'Vrátí razítka: vestavěná (cz, cz-studie – jen duplikovat) a vlastní (id, název, rozměr w × h mm, logo, ' +
    'kolik výkresů ho používá). S titleBlockId navíc kresbu vlastního razítka (id položek, druh, at = první úchyt v mm, text s poli ' +
    'česky) a pomocné kóty (dims: id, orientace, odkazy, value = rozměr v mm). Zápis: titleBlock.duplicate / ' +
    'create / update, draft.create › titleBlockId, titleBlock.addField, titleBlock.addDim / setDimValue.',
  group: 'Výkresy',
  params: S.object({ titleBlockId: { type: 'string' } }, []),
  run(m, p) {
    const blocks = titleBlockChoices(m).map((b) => ({
      ...b,
      size: titleBlockSize(m, b.id),
      logo: titleBlockLogo(m, b.id) ?? null,
      offset: titleBlockOffset(m, b.id),
      sheets: used(m, b.id),
    }));
    if (!p.titleBlockId) return { blocks };
    const items = paperDrafts(m, 'titleBlock', p.titleBlockId).map((d) => ({
      id: d.id,
      kind: d.shape.kind,
      at: shapeVertices(d.shape)[0] ?? null,
      ...(d.shape.kind === 'text' || d.shape.kind === 'label' ? { text: keysToLabels(m, d.shape.text) } : {}),
    }));
    const b = m.titleBlocks?.[p.titleBlockId];
    const dims = b ? validBlockDims(m, b).map((d) => ({ ...d, value: blockDimValue(m, b, d) })) : [];
    return { blocks, items, dims };
  },
});

export const titleBlockFields = defineQuery<Record<string, never>, unknown>({
  name: 'titleBlock.fields',
  label: 'Pole razítka',
  description:
    'Vrátí pole pro texty razítka po skupinách (Projekt, Stavba, …, vlastní pole, Výkres): klíč, český název ' +
    'a hodnotu z projektu (pole výkresu se doplní na každém výkrese). Text razítka píše pole {Název pole}.',
  group: 'Výkresy',
  params: S.object({}, []),
  run: (m) => ({
    groups: fieldCatalog(m).map((g) => ({
      key: g.key,
      label: g.label,
      fields: g.fields.map((f) => ({ ...f, value: fieldValue(m, null, f.key) })),
    })),
  }),
});
