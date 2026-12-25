"use client";

import { useRef } from "react";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function PageBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !scope.current) return;
      const items = scope.current.querySelectorAll("[data-desk-item]");
      const targets = items.length > 0 ? items : scope.current.children;
      gsap.fromTo(
        targets,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION.deskDuration,
          stagger: MOTION.deskStagger,
          ease: MOTION.easeOut,
          clearProps: "transform",
        },
      );
    },
    { scope },
  );

  return (
    <div ref={scope} className={cn("flex w-full flex-col gap-5", className)}>
      {children}
    </div>
  );
}
