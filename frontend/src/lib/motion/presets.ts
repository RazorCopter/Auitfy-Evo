import type { Transition, Variants } from "motion/react";

/**
 * Preset di animazione Motion per Autify-Evo.
 * Fisica sobria e interrompibile da strumento professionale (zero overshoot).
 */
export const AUTIFY_SPRING: Transition = {
  type: "spring",
  bounce: 0.08,
  visualDuration: 0.28,
};

export const AUTIFY_FAST_EASE: Transition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1],
};

export const AUTIFY_REDUCED_TRANSITION: Transition = {
  duration: 0.12,
};

export const fadeSlideUpVariants: Variants = {
  hidden: { opacity: 0, y: 16, filter: "blur(6px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: {
      duration: 0.52,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: { opacity: 0, y: -6, filter: "blur(2px)", transition: AUTIFY_FAST_EASE },
};

export const reducedFadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: AUTIFY_REDUCED_TRANSITION },
  exit: { opacity: 0, transition: AUTIFY_REDUCED_TRANSITION },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.03,
    },
  },
};
