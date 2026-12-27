// Řez v editoru skříně (připomínka uživatele 2026-12-11 / 3): poloha svislého řezu napříč skříní, kterou
// uživatel posune tahem v půdorysu nebo v čele editoru, a jeho směr. Uloží se na skříň (Zpět); null = zpět na výchozí polohu.
import { cabinetBox } from '../../cabinet/frame.ts';
import type { Id } from '../../ids/index.ts';
import type { SectionDirection } from '../../section/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

interface EditorCutParams {
  readonly cabinetId: Id;
  readonly at?: number | null;
  readonly look?: SectionDirection;
}

export const cabinetSetEditorCut = defineCommand<EditorCutParams>({
  name: 'cabinet.setEditorCut',
  label: 'Posunout nebo otočit řez skříní',
  description:
    'Poloha a směr svislého řezu napříč skříní v editoru nábytku: at = vzdálenost od levého boku (mm, uvnitř šířky), ' +
    'null = výchozí poloha (vybraná přihrádka); look = kam se řez dívá při pohledu na čelo (left = doleva, right = ' +
    'doprava). Co chybí, zůstane. Řez v editoru se hned překreslí, nový výkres kusu ho převezme.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      at: { oneOf: [S.number('vzdálenost řezu od levého boku (mm)'), { type: 'null' }] },
      look: S.enumOf(['left', 'right'] as const, 'směr pohledu při pohledu na čelo'),
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, at, look }) {
    const c = cabinetOf(model, cabinetId);
    if (at === undefined && !look) fail('invalid-params', 'Zadej polohu (at) nebo směr (look)');
    const { editorCut: old, editorLook: was, ...rest } = c;
    const w = cabinetBox(c).dx;
    if (at != null && !(at > 0 && at < w))
      fail('invalid-params', `at: řez musí ležet uvnitř šířky skříně (0–${Math.round(w)} mm)`);
    const cut = at === undefined ? old : at === null ? undefined : Math.round(at * 10) / 10;
    const to = look ?? was;
    return {
      model: putCabinet(model, {
        ...rest,
        ...(cut !== undefined && { editorCut: cut }),
        ...(to && { editorLook: to }),
      }),
    };
  },
});
