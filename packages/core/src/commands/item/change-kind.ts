// Jiný druh téhož předmětu (Závěsné ↔ Stojící v panelu vybraného WC): kus si nechá id, stěnu i osu, míry dostane ze
// své nové šablony.
import { isCornerItem, isWallFixture } from '../../fixture/kind.ts';
import { cornerAxis, fixtureAt } from '../../fixture/place.ts';
import { spotOfItem } from '../../fixture/spot.ts';
import type { Id } from '../../ids/index.ts';
import { sourceKey, sourceOf, typeTemplate } from '../../item/template-for.ts';
import type { Item, ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { checkedParams, GROUP, itemOf, putItem, TEMPLATE_SCHEMA } from './shared.ts';
import { newItemType } from './types.ts';

function typeOf(m: Model, ctx: CommandContext, template: string): { model: Model; type: ItemType } {
  const src = sourceOf(m, template);
  const have = src && Object.values(m.itemTypes).find((t) => sourceKey(t.source) === sourceKey(src));
  return have ? { model: m, type: have } : newItemType(m, ctx, template, {});
}

export const itemChangeKind = defineCommand<{ itemId: Id; template: string }>({
  name: 'item.changeKind',
  label: 'Změnit druh předmětu',
  description:
    'Změní zařizovací předmět u stěny itemId na jinou šablonu template (wcWall ↔ wc, shower ↔ showerTray, tapWall ↔ tapConcealed, bidetWall ↔ bidet, bathtub ↔ bathtubFree ↔ bathtubCorner, washbasin ↔ washbasinDouble, washer ↔ dryer, towelRadiator ↔ radiator): id, stěna a osa ' +
    '(vana a sprcha v rohu svůj roh) zůstanou, míry a výška jsou výchozí nové šablony.',
  group: GROUP,
  params: S.object({ itemId: S.id, template: TEMPLATE_SCHEMA }, ['itemId', 'template']),
  run(given, p, ctx) {
    const it = itemOf(given, p.itemId);
    const { model, type } = typeOf(given, ctx, p.template);
    const t = typeTemplate(model, type);
    const { stale: _stale, ...fresh } = it;
    const next: Item = {
      ...fresh,
      typeId: type.id,
      params: checkedParams(t, type.params),
      elevation: t.elevation ?? 0,
    };
    if (!isWallFixture(given, it) || !isWallFixture(model, next))
      fail(
        'invalid-params',
        'template: druh jde změnit jen mezi zařizovacími předměty, které stojí nebo visí u stěny',
      );
    const spot = spotOfItem(given, it);
    const t2 = spot && spot.turn === 0 ? cornerAxis(given, it, model, next, spot.line, spot.t) : spot?.t;
    const put = spot ? fixtureAt(model, next, { ...spot, t: t2 ?? spot.t }) : next;
    // Sprcha i rohová vana zůstává ve svém rohu, tedy i s ručním zrcadlením.
    const kept =
      isCornerItem(given, it) && isCornerItem(model, next) ? { ...put, mirrored: it.mirrored } : put;
    return { model: putItem(model, kept) };
  },
});
