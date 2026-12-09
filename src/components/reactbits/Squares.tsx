"use client";

import React, { useEffect, useRef } from "react";

interface SquaresProps {
  squareSize?: number;
  borderColor?: string;
  hoverFillColor?: string;
  className?: string;
}

export function Squares({
  squareSize = 44,
  borderColor = "rgba(24, 24, 27, 0.055)",
  hoverFillColor = "rgba(24, 24, 27, 0.035)",
  className = "",
}: SquaresProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoveredSquare = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let offset = 0;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const startX = -(offset % squareSize);
      const startY = -(offset % squareSize);

      for (let x = startX; x < canvas.width; x += squareSize) {
        for (let y = startY; y < canvas.height; y += squareSize) {
          const gx = Math.floor((x - startX) / squareSize);
          const gy = Math.floor((y - startY) / squareSize);
          if (
            hoveredSquare.current &&
            hoveredSquare.current.x === gx &&
            hoveredSquare.current.y === gy
          ) {
            ctx.fillStyle = hoverFillColor;
            ctx.fillRect(x, y, squareSize, squareSize);
          }
          ctx.strokeStyle = borderColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, squareSize, squareSize);
        }
      }

      offset = (offset + 0.15) % squareSize;
      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw);

    const handleMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const start = -(offset % squareSize);
      hoveredSquare.current = {
        x: Math.floor((mx - start) / squareSize),
        y: Math.floor((my - start) / squareSize),
      };
    };

    const handleLeave = () => {
      hoveredSquare.current = null;
    };

    window.addEventListener("mousemove", handleMove);
    canvas.addEventListener("mouseleave", handleLeave);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMove);
      canvas.removeEventListener("mouseleave", handleLeave);
    };
  }, [squareSize, borderColor, hoverFillColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
