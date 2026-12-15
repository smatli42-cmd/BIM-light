// Příkazy bloků Editoru 2D (ED2).
import { blockCreate, blockDelete, blockDuplicate, blockSetBase, blockUpdate } from './block.ts';
import { blockAddDim, blockDeleteDim, blockSetDimValue } from './dims.ts';
import { blockFromSelection } from './from-selection.ts';

export const BLOCK_COMMANDS = [
  blockCreate,
  blockUpdate,
  blockDuplicate,
  blockDelete,
  blockSetBase,
  blockFromSelection,
  blockAddDim,
  blockSetDimValue,
  blockDeleteDim,
] as const;
