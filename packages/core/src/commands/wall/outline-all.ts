// Příkazy stěny z obrysu (STAV-steny-tvar).
import { wallFromDraft, wallFromRegion } from './outline-convert.ts';
import { wallFromOutline, wallSetOutline } from './outline.ts';

export const WALL_OUTLINE_COMMANDS = [wallFromOutline, wallSetOutline, wallFromDraft, wallFromRegion];
