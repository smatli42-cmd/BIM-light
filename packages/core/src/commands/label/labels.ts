// Příkazy popisek prvků (docs/navrh-editor-popisek.md, kap. 6): typ popisky a odkazová čára; přidání je v add.ts,
// posun v move.ts, přepis označení v set-mark.ts. Popisky oken, dveří a značky stěn mají data jinde než nábytek.
import type { Id } from '../../ids/index.ts';
import { isFootingLabel } from '../../footing/label-place.ts';
import { labelTypesOf } from '../../label/registry.ts';
import { labelTargetOf } from '../../label/usage.ts';
import type { Model } from '../../model/types.ts';
import { findWall } from '../../wall/queries.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { labelAdd, labelAddAll } from './add.ts';
import { change, linkedLabels, targets } from './linked.ts';
import { labelMove } from './move.ts';
import { labeledOpenings, PLACE, setOpeningLeader, setOpeningType, type PlaceParam } from './opening-type.ts';
import { ELEMENTS, GROUP, LABELS, TYPE } from './params.ts';
import { setPieceType, setSpotType } from './piece-type.ts';
import { labelSetMark } from './set-mark.ts';
import { selectedWallTags, setWallTagType } from './wall-type.ts';

/** Výběr v parametrech: okna, dveře a značky stěn zvlášť, zbytek jsou kusy s vloženou popiskou. */
function split(m: Model, p: { labelIds?: Id[]; elementIds?: Id[] }) {
  const openings = labeledOpenings(m, p.elementIds ?? []);
  const tags = selectedWallTags(m, [...(p.labelIds ?? []), ...(p.elementIds ?? [])]);
  const rest = p.elementIds?.filter((id) => !m.openings[id] && !findWall(m, id));
  const labels = p.labelIds?.filter((id) => !m.wallTags[id]);
  const only = openings.length + tags.length > 0 && !rest?.length && !labels?.length;
  const pieces = { ...(labels && { labelIds: labels }), ...(rest && { elementIds: rest }) };
  return { openings, tags, pieces: only ? null : pieces };
}

export const labelSetType = defineCommand<{
  labelIds?: Id[];
  elementIds?: Id[];
  typeId: Id | null;
  place?: PlaceParam;
}>({
  name: 'label.setType',
  label: 'Změnit typ popisky',
  description:
    'Dá prvkům (elementIds, nebo podle jejich popisek labelIds) vlastní typ popisky; null = zpět na výchozí typ ' +
    'projektu. Prvek má na všech výkresech stejnou popisku, změní se tedy všechny jeho popisky. elementIds smí být ' +
    'i okna, dveře a stěny se značkou (typ musí být jejich druhu, u dveří place = které místo). Ostatních popisek se nedotkne; ' +
    'vzhled všech najednou mění labelType.update.',
  group: GROUP,
  params: S.object(
    {
      labelIds: LABELS,
      elementIds: ELEMENTS,
      typeId: { oneOf: [S.id, { type: 'null' }], description: TYPE.description },
      place: PLACE,
    },
    ['typeId'],
  ),
  run(model, p) {
    const type = p.typeId ? labelTypesOf(model.display)[p.typeId] : undefined;
    if (p.typeId && !type) fail('not-found', `Typ popisky ${p.typeId} neexistuje (labelType.list)`);
    const { openings, tags, pieces } = split(model, p);
    const m = setWallTagType(setOpeningType(model, openings, p.place, p.typeId), tags, p.typeId);
    if (!pieces) return { model: m };
    const all = linkedLabels(m, pieces);
    if (type && all.some((d) => labelTargetOf(d) !== type.target))
      fail('invalid', `Typ popisky „${type.name}“ je pro jiný druh prvku`);
    // Základ má víc popisek s různým obsahem, typ proto dostane jen ta vybraná.
    const own = setSpotType(m, all.filter(isFootingLabel), p.typeId);
    const ids = all.filter((d) => !isFootingLabel(d)).map((d) => d.shape.link.elementId);
    return { model: ids.length ? setPieceType(own, ids, p.typeId) : own };
  },
});

export const labelSetLeader = defineCommand<{
  labelIds?: Id[];
  elementIds?: Id[];
  leader: 'auto' | 'off' | null;
}>({
  name: 'label.setLeader',
  label: 'Odkazová čára popisky',
  description:
    'Odkazová čára jen u těchto popisek: auto = sama, když je celá popiska mimo prvek, off = nikdy, null = podle ' +
    'typu popisky. elementIds smí být i okna a dveře (čára jejich kolečka s označením).',
  group: GROUP,
  params: S.object(
    {
      labelIds: LABELS,
      elementIds: ELEMENTS,
      leader: { oneOf: [S.enumOf(['auto', 'off'], 'automaticky / nikdy'), { type: 'null' }] },
    },
    ['leader'],
  ),
  run(model, p) {
    const { openings, tags, pieces } = split(model, p);
    if (tags.length) fail('invalid', 'Značka stěny stojí u líce, odkazovou čáru nemá');
    const m = setOpeningLeader(model, openings, p.leader);
    if (!pieces) return { model: m };
    return change(m, targets(m, pieces), (d) => {
      const { leader: _old, ...shape } = d.shape;
      return { ...d, shape: { ...shape, ...(p.leader && { leader: p.leader === 'auto' }) } };
    });
  },
});

export const LABEL_COMMANDS = [
  labelAdd,
  labelAddAll,
  labelSetType,
  labelSetMark,
  labelMove,
  labelSetLeader,
] as const;
