"use client";

import React from "react";

interface ShinyTextProps {
  text: string;
  className?: string;
  speedSeconds?: number;
}

export function ShinyText({
  text,
  className = "",
  speedSeconds = 4,
}: ShinyTextProps) {
  return (
    <span
      className={`inline-block bg-clip-text text-transparent animate-[rb-shine_var(--shine-speed)_linear_infinite] ${className}`}
      style={
        {
          "--shine-speed": `${speedSeconds}s`,
          backgroundImage:
            "linear-gradient(110deg, #52525b 35%, #09090b 50%, #52525b 65%)",
          backgroundSize: "240% 100%",
        } as React.CSSProperties
      }
    >
      {text}
    </span>
  );
}
