// The registry maps activity IDs to LOCAL scene code, not JavaScript stored in Supabase.
export const sceneRegistry = {
  L6P1: () => import('../worlds/world-2/level-6/phase-1/Phase1Scene.js'),
  L1P1: () => import('../worlds/world-1/level-1/phase-1/Phase1Scene.js'),
  L1P2: () => import('../worlds/world-1/level-1/phase-2/Phase2Scene.js'),
  L2P1: () => import('../worlds/world-1/level-2/phase-1/Phase1Scene.js'),
  L2P2: () => import('../worlds/world-1/level-2/phase-2/Phase2Scene.js'),
}
