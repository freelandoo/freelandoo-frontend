// features/meu-mundo/ui/guide/trail — o motor da LIÇÃO TRAVADA (G3, 18/12). A API para as lições (G5).
export { registerLesson, queueLesson, dropLesson, emitTrailSignal, waitTrailSignal, trailRunning, useTrailState } from "./store"
export type { TrailLesson, TrailStep } from "./types"
export { TrailHost, TRAIL_STUCK_MS } from "./trail-host"
export { CORRIDOR_W, corridorLocked, currentGuidePath } from "../../../engine/guide-corridor"
export { TRAIL_LESSONS, TRAIL_TRAIN_FIGHT } from "./lessons"
export { hitSignal, installTrailLessons, FAMILY_LESSON, LEVEL_LESSON } from "./progress"
