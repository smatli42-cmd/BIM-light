// Knihovna Moje atypy (A5b) – veřejné rozhraní jádra pro web a most k AI.
export {
  entryObject as atypEntryObject,
  parseAtypEntry,
  parseAtypLibrary,
  peekAtypEntry,
  serializeAtypEntry,
  serializeAtypLibrary,
} from './file.ts';
export type { AtypEntryLoad, AtypLibraryLoad } from './file.ts';
export { assemblyPackage, atypKindOf, atypPackage } from './pack.ts';
export { AtypLibraryStore, atypLibraryFileName } from './store.ts';
export type { AtypImportResult, SaveAtypInput, StoredAtypEntry } from './store.ts';
export { entryOutlines, entryPieces, placedOutlines, summarizeAtypEntry } from './summary.ts';
export {
  ATYP_ENTRY_FORMAT,
  ATYP_FILE_EXTENSION,
  ATYP_KIND_NAMES,
  ATYP_KINDS,
  ATYP_LIBRARY_DIR,
  ATYP_LIBRARY_FORMAT,
} from './types.ts';
export type {
  AtypCategory,
  AtypEntry,
  AtypEntryMeta,
  AtypEntrySummary,
  AtypKind,
  AtypLibraryItem,
} from './types.ts';
export type { AtypLibraryLink } from '../furniture/library-link.ts';
export { atypUsage } from '../furniture/library-link.ts';
export {
  DEFAULT_CATEGORIES,
  defaultCategory,
  freeName,
  isDefaultCategory,
  libraryCategories,
} from './categories.ts';
export { ATYP_LIBRARY_OPS, duplicateEntry, manageAtypLibrary } from './manage.ts';
export type { AtypLibraryData, AtypLibraryOp } from './manage.ts';
export { libraryObject as atypLibraryObject } from './file.ts';
export { atypEntryPreview } from './preview.ts';
export type { PreviewPiece } from './preview.ts';
export { ATYP_UPDATE_KEEPS, atypDiff } from './diff.ts';
export type { AtypDiff, AtypChange } from './diff.ts';
export { LINK_STATES, atypCopies, atypLinkState } from './link-state.ts';
export type { AtypCopy, AtypLinkInfo, AtypLinkState } from './link-state.ts';
export { IMPORT_CHOICES, applyImport, importPlan } from './import.ts';
export type { ImportChoice, ImportPick, ImportRow } from './import.ts';
export { ADD_MODES, addAtyps, atypContent, entryOfItem, itemOfEntry, projectAtyps } from './project.ts';
export type { AddMode, ProjectAtyps } from './project.ts';
export { libraryRows, atypRow } from './union.ts';
export type { LibraryRow } from './union.ts';
