"use client";

import { motion } from "motion/react";
import { BookOpen, Sparkles, MessageCircle, GraduationCap, Star, PenTool } from "lucide-react";

const FLOATERS = [
  { Icon: BookOpen, top: "14%", left: "10%", size: 44, delay: 0, duration: 7, color: "text-brown-500" },
  { Icon: Sparkles, top: "22%", left: "84%", size: 32, delay: 0.6, duration: 6, color: "text-petrol-500" },
  { Icon: MessageCircle, top: "68%", left: "8%", size: 38, delay: 1.2, duration: 8, color: "text-olive-500" },
  { Icon: GraduationCap, top: "10%", left: "50%", size: 40, delay: 0.3, duration: 9, color: "text-brown-500" },
  { Icon: Star, top: "72%", left: "90%", size: 26, delay: 0.9, duration: 6.5, color: "text-gold-500" },
  { Icon: PenTool, top: "78%", left: "48%", size: 30, delay: 1.6, duration: 7.5, color: "text-petrol-500" },
];

export function HeroBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Organic gradient mesh */}
      <div className="absolute -top-40 -left-32 h-[30rem] w-[30rem] rounded-full bg-brown-400/40 blur-[100px]" />
      <div className="absolute -top-24 right-[-10rem] h-[26rem] w-[26rem] rounded-full bg-petrol-400/35 blur-[100px]" />
      <div className="absolute top-40 left-1/3 h-[22rem] w-[22rem] rounded-full bg-olive-400/30 blur-[110px]" />
      <div className="absolute bottom-[-8rem] left-1/4 h-[28rem] w-[28rem] rounded-full bg-gold-400/25 blur-[110px]" />
      <div className="absolute bottom-[-10rem] right-[-6rem] h-[24rem] w-[24rem] rounded-full bg-brown-500/25 blur-[100px]" />

      {/* Grain texture for depth */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.05] mix-blend-multiply">
        <filter id="soku-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#soku-grain)" />
      </svg>

      {/* Floating decorative icons */}
      {FLOATERS.map(({ Icon, top, left, size, delay, duration, color }, i) => (
        <motion.div
          key={i}
          className={`absolute ${color}`}
          style={{ top, left }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 0.35, y: [0, -14, 0] }}
          transition={{
            opacity: { duration: 1, delay },
            y: { duration, delay, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          <div className="rounded-2xl bg-card/70 p-2.5 shadow-sm backdrop-blur-sm">
            <Icon style={{ width: size, height: size }} strokeWidth={1.5} />
          </div>
        </motion.div>
      ))}

      {/* Soft fade to page background at the edges */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
    </div>
  );
}
