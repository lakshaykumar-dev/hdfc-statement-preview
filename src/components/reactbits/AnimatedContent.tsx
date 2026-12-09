"use client";

import React from "react";
import { motion } from "motion/react";

interface AnimatedContentProps {
  children: React.ReactNode;
  distance?: number;
  direction?: "vertical" | "horizontal";
  reverse?: boolean;
  delay?: number;
  duration?: number;
  className?: string;
}

export function AnimatedContent({
  children,
  distance = 18,
  direction = "vertical",
  reverse = false,
  delay = 0,
  duration = 0.45,
  className = "",
}: AnimatedContentProps) {
  const offset = reverse ? -distance : distance;
  const initial =
    direction === "horizontal"
      ? { opacity: 0, x: offset }
      : { opacity: 0, y: offset };

  return (
    <motion.div
      initial={initial}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{
        duration,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
