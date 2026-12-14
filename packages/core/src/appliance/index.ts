// Vestavné spotřebiče (STAV-nabytek-spotrebice S1–S3).
export * from './types.ts';
export {
  hostPath,
  hostSlot,
  hostedPose,
  nicheProblem,
  spaceLabel,
  followAppliances,
  type HostSlot,
} from './host.ts';
export { freeSpaces, pickSpace, type SpacePick } from './fit.ts';
export { hoodElevation, HOOD_CLEARANCE } from './hood.ts';
export { allApplianceFacts, isAppliance, nicheText, type ApplianceFacts } from './facts.ts';
