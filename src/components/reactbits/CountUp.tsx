"use client";

import React, { useEffect, useRef } from "react";
import { useMotionValue, useSpring } from "motion/react";

interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  className?: string;
}

export function CountUp({
  to,
  from = 0,
  duration = 0.85,
  decimals = 2,
  prefix = "",
  suffix = "",
  locale = "en-IN",
  className = "",
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(from);
  const damping = 22 + 36 * (1 / Math.max(0.3, duration));
  const stiffness = 120 * (1 / Math.max(0.3, duration));
  const springValue = useSpring(motionValue, { damping, stiffness });

  const formatNum = (val: number) => {
    const abs = Math.abs(val);
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(abs);
    const sign = val < 0 ? "-" : "";
    return `${sign}${prefix}${formatted}${suffix}`;
  };

  useEffect(() => {
    motionValue.set(to);
  }, [motionValue, to]);

  useEffect(() => {
    const unsubscribe = springValue.on("change", (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNum(latest);
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [springValue, decimals, prefix, suffix, locale]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatNum(to)}
    </span>
  );
}
