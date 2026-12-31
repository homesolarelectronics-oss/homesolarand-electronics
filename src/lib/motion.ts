/**
 * Shared spring curves for Framer Motion. Springs are interruptible by
 * design: rapid clicks retarget the element mid-flight instead of waiting for
 * a fixed-duration tween to finish.
 */
export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 520,
  damping: 38,
  mass: 0.7,
};

export const SPRING_SOFT = {
  type: "spring" as const,
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

export const SPRING_LAYOUT = {
  type: "spring" as const,
  stiffness: 420,
  damping: 36,
  mass: 0.8,
};
