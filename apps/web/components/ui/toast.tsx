"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/cn";

export type ToastKind = "success" | "error" | "info" | "warning";

export interface ToastInput {
  kind?: ToastKind;
  title: string;
  body?: string;
  /** Optional link, e.g. to an explorer transaction. */
  href?: string;
  hrefLabel?: string;
  durationMs?: number;
}

interface ToastRecord extends Required<Pick<ToastInput, "title" | "kind">> {
  id: number;
  body?: string;
  href?: string;
  hrefLabel?: string;
}

const ToastContext = createContext<{ toast: (t: ToastInput) => void } | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

const kindStyles: Record<ToastKind, string> = {
  success: "border-accent-edge",
  error: "border-danger/30",
  warning: "border-warning/30",
  info: "border-edge-strong",
};

const kindDot: Record<ToastKind, string> = {
  success: "bg-accent",
  error: "bg-danger",
  warning: "bg-warning",
  info: "bg-fg-subtle",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = ++idRef.current;
      const record: ToastRecord = {
        id,
        kind: input.kind ?? "info",
        title: input.title,
        body: input.body,
        href: input.href,
        hrefLabel: input.hrefLabel,
      };
      setToasts((prev) => [...prev.slice(-4), record]);
      const duration = input.durationMs ?? 5000;
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className={cn(
                "pointer-events-auto rounded-xl border bg-bg-overlay/95 p-3.5 shadow-dialog backdrop-blur-xl",
                kindStyles[t.kind]
              )}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", kindDot[t.kind])}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-fg">{t.title}</p>
                  {t.body && (
                    <p className="mt-0.5 text-[13px] leading-5 text-fg-muted">{t.body}</p>
                  )}
                  {t.href && (
                    <a
                      href={t.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-block text-[13px] font-medium text-accent-bright hover:underline"
                    >
                      {t.hrefLabel ?? "View transaction"}
                    </a>
                  )}
                </div>
                <button
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                  className="rounded-md p-1 text-fg-subtle transition-colors hover:text-fg"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                    <path
                      d="M2.5 2.5l7 7M9.5 2.5l-7 7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
