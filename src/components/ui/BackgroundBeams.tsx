"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function BackgroundBeams({ className }: { className?: string }) {
  const paths = [
    "M-380 -189C-380 -189 -312 216 152 343C616 470 684 875 684 875",
    "M-373 -197C-373 -197 -305 208 159 335C623 462 691 867 691 867",
    "M-366 -205C-366 -205 -298 200 166 327C630 454 698 859 698 859",
  ];
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <svg className="absolute h-full w-full" viewBox="0 0 696 316" fill="none" aria-hidden>
        {paths.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            stroke={`url(#sf-beam-${i})`}
            strokeOpacity="0.4"
            strokeWidth="1.25"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: 3.2 + i * 0.6,
              repeat: Infinity,
              repeatType: "loop",
              ease: "linear",
            }}
          />
        ))}
        <defs>
          {paths.map((_, i) => (
            <linearGradient key={i} id={`sf-beam-${i}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#c4a574" stopOpacity="0" />
              <stop offset="50%" stopColor="#e8c48a" stopOpacity="1" />
              <stop offset="100%" stopColor="#c4a574" stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
      </svg>
    </div>
  );
}
