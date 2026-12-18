// Společná schémata vstupu nástrojů čtení výkresu PDF (obdélník, list, bod, rámec, oblast).
import type { JsonSchema } from '@bim-light/core';

export const RECT: JsonSchema = {
  type: 'object',
  description: 'obdélník v mm papíru, y nahoru, počátek vlevo dole',
  properties: {
    x0: { type: 'number' },
    y0: { type: 'number' },
    x1: { type: 'number' },
    y1: { type: 'number' },
  },
  required: ['x0', 'y0', 'x1', 'y1'],
  additionalProperties: false,
};
export const SHEET: JsonSchema = { type: 'string', description: 'id listu z pdf_open' };
export const POINT: JsonSchema = {
  type: 'object',
  properties: { x: { type: 'number' }, y: { type: 'number' } },
  required: ['x', 'y'],
  additionalProperties: false,
};
export const FRAME: JsonSchema = {
  type: 'object',
  description:
    'rámec pohledu: odpověď ve skutečných mm – bod = otočit((papír − origin) · scale, rotation) + at; ' +
    'scale 25 = 1:25, origin bod na papíře (mm), rotation stupně proti hodinám, at kam padne počátek',
  properties: { scale: { type: 'number' }, origin: POINT, rotation: { type: 'number' }, at: POINT },
  required: ['scale'],
  additionalProperties: false,
};
export const REGION: JsonSchema = { type: 'string', description: 'oblast z pdf_open (R1…)' };
export const STR_LIST = (d: string): JsonSchema => ({
  type: 'array',
  items: { type: 'string' },
  description: d,
});
