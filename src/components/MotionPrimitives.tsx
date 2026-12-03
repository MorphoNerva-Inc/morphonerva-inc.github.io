import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

type RevealProps = { children: ReactNode; className?: string };

/** Progressive enhancement: content remains visible before JavaScript runs. */
export function MotionReveal({ children, className }: RevealProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      data-motion="reveal"
      initial={false}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function MotionSectionHeader({ children, className }: RevealProps) {
  return <MotionReveal className={className}>{children}</MotionReveal>;
}

export function MotionCard({ children, className }: RevealProps) {
  return <MotionReveal className={className}>{children}</MotionReveal>;
}
