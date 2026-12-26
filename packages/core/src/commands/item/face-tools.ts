// Nástroje kusu na ploše (maketa menu nábytku, „Nastavit panel“): Vyplnit desku a zrcadlový protějšek podle osy.
import { countOnFace } from '../../item/face-fields.ts';
import { facePose } from '../../item/face-frame.ts';
import { twinItem, twinOf } from '../../item/face-twin.ts';
import { itemTemplateOf } from '../../item/frame.ts';
import { faceOf, hostKey, type FaceMount } from '../../item/mount-types.ts';
import { gridOf } from '../../item/panel-grid.ts';
import type { Id } from '../../ids/index.ts';
import type { Item } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { arrayed } from './array.ts';
import { GROUP, itemOf, putItem } from './shared.ts';

const faceMust = (it: Item): FaceMount =>
  faceOf(it) ??
  fail('invalid', 'Předmět neleží na ploše – nejdřív ho ulož (item.update › mount { kind: "face" })');

/** Ostatní panely na téže straně téhož dílce. */
function neighbours(m: Model, it: Item, mount: FaceMount): Id[] {
  return Object.values(m.items).flatMap((x) => {
    const f = faceOf(x);
    const same = f && f.side === mount.side && hostKey(f.host) === hostKey(mount.host);
    return same && x.id !== it.id && itemTemplateOf(m, x)?.panel ? [x.id] : [];
  });
}

export const itemFillFace = defineCommand<{ itemId: Id; gap?: number }>({
  name: 'item.fillFace',
  label: 'Vyplnit desku panely',
  description:
    'Vyplní plochu, na které panel leží, tolika poli jeho míry, kolik se jich vejde, souměrně podle os. Panely, které ' +
    'na téže straně desky už jsou, nahradí. gap = mezera mezi poli (mm; chybí = dosavadní). Jeden krok Zpět.',
  group: GROUP,
  examples: [{ itemId: 'ITEM_ID', gap: 10 }],
  params: S.object({ itemId: S.id, gap: S.number('mezera mezi poli (mm)') }, ['itemId']),
  run(model, p, ctx) {
    const it = itemOf(model, p.itemId);
    const mount = faceMust(it);
    const t = itemTemplateOf(model, it);
    if (!t?.panel) fail('invalid', 'Vyplnit desku jde jen čalouněným panelem');
    if (p.gap !== undefined && p.gap < 0) fail('invalid-params', 'gap: mezera nesmí být záporná');
    const gap = p.gap ?? gridOf(t, it.params)?.gap ?? 0;
    const own: Item = t?.panel?.grid ? { ...it, params: { ...it.params, gap } } : it;
    const n = countOnFace(model, own, mount, gap) ?? fail('invalid', 'Plocha neexistuje');
    const gone = new Set(neighbours(model, it, mount));
    const items = Object.fromEntries(Object.entries(model.items).filter(([id]) => !gone.has(id)));
    const out = arrayed({ ...model, items }, own, { ...n, gap: [gap, gap], fill: true }, ctx);
    const text = `Deska je vyplněná: ${n.cols} × ${n.rows}.`;
    return {
      ...out,
      notes: [gone.size ? `${text} Dřívější panely na ní nahradila mřížka (${gone.size}).` : text],
    };
  },
});

export const itemMirrorOnFace = defineCommand<{ itemId: Id }>({
  name: 'item.mirrorOnFace',
  label: 'Souměrně podle osy plochy',
  description:
    'Ke kusu na ploše (bok, dvířka, deska, stěna) přidá druhý, zrcadlově podle svislé osy plochy; na dvířkách ' +
    'dvoukřídlé skříně na druhá dvířka. Vrací id nového kusu.',
  group: GROUP,
  examples: [{ itemId: 'ITEM_ID' }],
  params: S.object({ itemId: S.id }, ['itemId']),
  run(model, { itemId }, ctx) {
    const it = itemOf(model, itemId);
    const twin = twinOf(model, it, faceMust(it));
    if (typeof twin === 'string') return fail('invalid', `Souměrný kus nejde: ${twin}`);
    if (twinItem(model, it)) return fail('invalid', 'Souměrný kus už na druhé straně osy je');
    const { mark: _m, manualMark: _h, ...copy } = it;
    const next: Item = { ...copy, ...twin, id: ctx.newId() };
    const pose = facePose(model, next, twin.mount) ?? fail('invalid', 'Souměrný kus by vyšel mimo plochu');
    return { model: putItem(model, { ...next, ...pose }), created: [next.id] };
  },
});
