"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ParticleField } from "./particle-field";

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: [0.25, 1, 0.5, 1] as const },
  },
};

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-edge">
      <ParticleField />
      {/* Radial emerald glow behind the headline */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 rounded-full opacity-25"
        style={{
          background:
            "radial-gradient(ellipse at center, rgb(16 185 129 / 0.25) 0%, transparent 65%)",
        }}
      />

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="relative mx-auto flex max-w-[1440px] flex-col items-center px-4 pb-24 pt-28 text-center sm:px-6 sm:pt-36 lg:px-8"
      >
        <motion.p
          variants={item}
          className="mb-6 flex items-center gap-2 rounded-full border border-accent-edge bg-accent-subtle px-3.5 py-1.5 text-[13px] font-medium text-accent-bright"
        >
          <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" aria-hidden />
          Atomic swaps, live on Solana
        </motion.p>

        <motion.h1
          variants={item}
          className="max-w-4xl text-balance text-5xl font-semibold leading-[1.05] tracking-tight text-fg sm:text-7xl lg:text-8xl"
        >
          Trade Anything.
          <br />
          <span className="bg-gradient-to-r from-accent-bright to-accent bg-clip-text text-transparent">
            Trust Nothing.
          </span>
        </motion.h1>

        <motion.p
          variants={item}
          className="mt-7 max-w-2xl text-balance text-base leading-7 text-fg-muted sm:text-lg sm:leading-8"
        >
          The world&apos;s first trustless marketplace for trading NFTs, tokens,
          SOL, and custom asset bundles through atomic smart contract swaps.
          Every trade settles completely — or not at all.
        </motion.p>

        <motion.div variants={item} className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link href="/create">
            <Button size="lg">Create Trade</Button>
          </Link>
          <Link href="/explore">
            <Button size="lg" variant="secondary">
              Explore Marketplace
            </Button>
          </Link>
        </motion.div>

        <motion.div
          variants={item}
          className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[13px] text-fg-subtle"
        >
          <span className="flex items-center gap-2">
            <ShieldIcon /> No custodians, ever
          </span>
          <span className="flex items-center gap-2">
            <BoltIcon /> Settles in one transaction
          </span>
          <span className="flex items-center gap-2">
            <CubeIcon /> NFTs, tokens, SOL &amp; bundles
          </span>
        </motion.div>
      </motion.div>
    </section>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className="text-accent">
      <path
        d="M8 1.5l5.5 2v4c0 3.3-2.3 5.9-5.5 7-3.2-1.1-5.5-3.7-5.5-7v-4l5.5-2z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M5.8 8l1.6 1.6 2.8-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className="text-accent">
      <path d="M9 1.5L3.5 9h4L7 14.5 12.5 7h-4L9 1.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function CubeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className="text-accent">
      <path
        d="M8 1.5l5.5 3v7l-5.5 3-5.5-3v-7l5.5-3zM8 8l5.5-3M8 8L2.5 5M8 8v6.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
