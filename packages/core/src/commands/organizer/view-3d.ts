// Styl a měřítko 3D pohledu v hromadné úpravě (navrh-obsah OB4): perspektiva měřítko nemá, stejný styl místní úpravy nemaže.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { CommandContext } from '../types.ts';
import { view3dSetScale } from '../view-3d/camera.ts';
import { view3dSetStyle } from '../view-3d/display.ts';
import { view3dOf } from '../view-3d/view-3d.ts';

export const viewSetStyle3d = (m: Model, viewId: Id, styleId: Id, ctx: CommandContext): Model =>
  view3dOf(m, viewId).styleId === styleId ? m : view3dSetStyle.run(m, { viewId, styleId }, ctx).model;

export const viewSetScale3d = (m: Model, viewId: Id, scale: number, ctx: CommandContext): Model =>
  view3dOf(m, viewId).projection === 'perspective' ? m : view3dSetScale.run(m, { viewId, scale }, ctx).model;
