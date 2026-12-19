"use client";

import { motion, MotionConfig } from "framer-motion";

const FLOATING_MOTIFS = [
  { id: 1, x: "6%", y: "12%", size: 78, duration: 15, delay: 0, rotate: 14 },
  { id: 2, x: "86%", y: "16%", size: 96, duration: 18, delay: 1.0, rotate: -16 },
  { id: 3, x: "12%", y: "72%", size: 84, duration: 16, delay: 0.5, rotate: 10 },
  { id: 4, x: "82%", y: "68%", size: 70, duration: 14, delay: 1.5, rotate: -12 },
  { id: 5, x: "50%", y: "84%", size: 62, duration: 20, delay: 0.2, rotate: 22 },
  { id: 6, x: "36%", y: "6%", size: 58, duration: 17, delay: 1.2, rotate: -10 },
];

const WEAVE_THREADS = [
  { id: "t1", top: "18%", duration: 9, delay: 0, width: "42%" },
  { id: "t2", top: "38%", duration: 12, delay: 1.8, width: "48%" },
  { id: "t3", top: "62%", duration: 10.5, delay: 0.8, width: "40%" },
  { id: "t4", top: "82%", duration: 13, delay: 2.2, width: "45%" },
];

export default function SongketBackground() {
  return (
    <MotionConfig reducedMotion="user">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F7F3EA]"
      >
        {/* Clearer woven Songket diamond lattice */}
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
              `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>
                <path d='M32 4 L60 32 L32 60 L4 32 Z' fill='none' stroke='#8B6514' stroke-width='1.3'/>
                <path d='M32 16 L48 32 L32 48 L16 32 Z' fill='none' stroke='#5C1414' stroke-width='1'/>
                <circle cx='32' cy='32' r='2.2' fill='#B58322'/>
              </svg>`
            )}")`,
            backgroundSize: "64px 64px",
          }}
        />

        {/* Stronger ambient gold & maroon blooms */}
        <motion.div
          className="absolute -top-28 -left-24 h-[28rem] w-[28rem] rounded-full bg-[#E5C16C]/35 blur-3xl"
          animate={{ x: [0, 44, 0], y: [0, 30, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute top-1/4 -right-28 h-[32rem] w-[32rem] rounded-full bg-[#6F1823]/15 blur-3xl"
          animate={{ x: [0, -38, 0], y: [0, -32, 0], scale: [1, 1.09, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -bottom-28 left-1/4 h-[26rem] w-[26rem] rounded-full bg-[#C9A032]/28 blur-3xl"
          animate={{ x: [0, 32, 0], y: [0, -24, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* More prominent golden silk shuttle threads */}
        {WEAVE_THREADS.map((thread) => (
          <motion.div
            key={thread.id}
            className="absolute h-[2px] bg-gradient-to-r from-transparent via-[#B58322]/85 to-transparent shadow-[0_0_8px_rgba(201,160,50,0.45)]"
            style={{ top: thread.top, width: thread.width, left: "-50%" }}
            animate={{ x: ["0vw", "200vw"] }}
            transition={{
              duration: thread.duration,
              delay: thread.delay,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        ))}

        {/* Clearer floating geometric Songket motifs */}
        {FLOATING_MOTIFS.map((m) => (
          <motion.svg
            key={m.id}
            viewBox="0 0 60 60"
            width={m.size}
            height={m.size}
            className="absolute text-[#9E6F16]"
            style={{ left: m.x, top: m.y }}
            animate={{
              y: [0, -22, 0],
              rotate: [0, m.rotate, 0],
              opacity: [0.32, 0.62, 0.32],
            }}
            transition={{
              duration: m.duration,
              delay: m.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <path
              d="M30 4 L56 30 L30 56 L4 30 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path
              d="M30 14 L46 30 L30 46 L14 30 Z"
              fill="currentColor"
              fillOpacity="0.22"
            />
            <circle cx="30" cy="30" r="2.8" fill="currentColor" />
          </motion.svg>
        ))}
      </div>
    </MotionConfig>
  );
}
