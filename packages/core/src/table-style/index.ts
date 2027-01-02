export * from './types.ts';
export { DEFAULT_TABLE_STYLE, NO_LINE } from './presets.ts';
export { applyPatch, diffPatch } from './patch.ts';
export {
  columnLook,
  factoryStyle,
  isOwnStyle,
  lookFor,
  scheduleBaseStyle,
  scheduleStyle,
  schedulesWithStyle,
  tableStyleOf,
  tableStyles,
} from './resolve.ts';
export {
  changedStyle,
  forSource,
  LINE_PRESET_LABELS,
  LINE_PRESETS,
  type LinePreset,
  type TableChange,
} from './change.ts';
