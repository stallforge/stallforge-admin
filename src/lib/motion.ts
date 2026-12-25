"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export { gsap, useGSAP };

export const MOTION = {
  easeOut: "power3.out",
  easeIn: "power3.in",
  easeInOut: "power2.inOut",
  deskDuration: 0.36,
  deskStagger: 0.05,
  rowDuration: 0.26,
  rowStagger: 0.035,
  drawerOpen: 0.32,
  drawerClose: 0.22,
  counterDuration: 0.55,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
