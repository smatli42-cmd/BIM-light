// Vestavné spotřebiče (STAV-nabytek-spotrebice S1–S3).
export * from './types.ts';
export {
  hostPath,
  hostSlot,
  hostedPose,
  nicheProblem,
  spaceLabel,
  followSlots,
  type HostSlot,
} from './host.ts';
export { applianceProblems, type ApplianceFix, type ApplianceProblem } from './problems.ts';
export { shownName } from './bay-name.ts';
export { arrangeFor, bayRefusal, isBayAppliance } from './arrange.ts';
export { slidingClash, slidingClashes } from './sliding-clash.ts';
export { freeSpaces, pickSpace, type SpacePick } from './fit.ts';
export { allApplianceFacts, isAppliance, nicheText, type ApplianceFacts } from './facts.ts';
