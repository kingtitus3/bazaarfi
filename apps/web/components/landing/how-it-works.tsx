"use client";

import { motion } from "framer-motion";

const steps = [
  {
    n: "01",
    title: "Build your bundle",
    body: "Pick any combination of NFTs, tokens, and SOL from your wallet, and define exactly what you want in return.",
  },
  {
    n: "02",
    title: "Assets are escrowed on-chain",
    body: "Your offer is locked in a program-owned vault. No company, no custodian, no admin key can touch it — only the smart contract.",
  },
  {
    n: "03",
    title: "Settlement is atomic",
    body: "When someone accepts, both sides swap in a single transaction. If any requirement fails, nothing moves. Ever.",
  },
] as const;

export function HowItWorks() {
  return (
    <section className="border-y border-edge bg-bg-elevated/40">
      <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
          Trustless by design
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-center text-sm leading-6 text-fg-subtle">
          BazaarFi never holds your assets. The blockchain enforces every trade
          so you don&apos;t have to trust anyone — including us.
        </p>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => (
            <motion.div
              key={step.n}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.1, ease: [0.25, 1, 0.5, 1] }}
              className="glass rounded-2xl p-6"
            >
              <span className="font-mono text-[13px] font-semibold text-accent-bright">
                {step.n}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-fg">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-fg-muted">{step.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
