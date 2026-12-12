// Řez v editoru skříně (připomínka uživatele 2026-12-11 / 3): poloha svislého řezu napříč skříní, kterou
// uživatel posune tahem v půdorysu editoru. Uloží se na skříň (Zpět); null = zpět na střed šířky.
import { cabinetBox } from '../../cabinet/frame.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

export const cabinetSetEditorCut = defineCommand<{ cabinetId: Id; at: number | null }>({
  name: 'cabinet.setEditorCut',
  label: 'Posunout řez skříní',
  description:
    'Poloha svislého řezu napříč skříní v editoru skříně: at = vzdálenost od levého boku (mm, uvnitř šířky); ' +
    'null = střed šířky. Řez v editoru se hned překreslí.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      at: { oneOf: [S.number('vzdálenost řezu od levého boku (mm)'), { type: 'null' }] },
    },
    ['cabinetId', 'at'],
  ),
  run(model, { cabinetId, at }) {
    const c = cabinetOf(model, cabinetId);
    const { editorCut: _old, ...rest } = c;
    if (at === null) return { model: putCabinet(model, rest) };
    const w = cabinetBox(c).dx;
    if (!(at > 0 && at < w))
      fail('invalid-params', `at: řez musí ležet uvnitř šířky skříně (0–${Math.round(w)} mm)`);
    return { model: putCabinet(model, { ...rest, editorCut: Math.round(at * 10) / 10 }) };
  },
});
