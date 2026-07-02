"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { WsEnvelope, WsEventName } from "@bazaarfi/shared";
import { WS_URL } from "@/lib/env";

type Listener = (envelope: WsEnvelope) => void;

interface WsContextValue {
  /** Subscribe to one or more realtime events. Returns an unsubscribe fn. */
  subscribe: (events: WsEventName[] | "*", listener: Listener) => () => void;
  connected: boolean;
}

const WsContext = createContext<WsContextValue | null>(null);

export function useWs() {
  const ctx = useContext(WsContext);
  if (!ctx) throw new Error("useWs must be used within WsProvider");
  return ctx;
}

/** Subscribe to realtime events with a stable handler. */
export function useWsEvent(events: WsEventName[] | "*", handler: Listener) {
  const { subscribe } = useWs();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return subscribe(events, (env) => handlerRef.current(env));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscribe, JSON.stringify(events)]);
}

export function WsProvider({ children }: { children: React.ReactNode }) {
  const listenersRef = useRef(
    new Map<Listener, { events: WsEventName[] | "*" }>()
  );
  const [connected, setConnected] = useState(false);
  const retryRef = useRef(0);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(WS_URL);
      } catch {
        scheduleReconnect();
        return;
      }
      ws.onopen = () => {
        retryRef.current = 0;
        setConnected(true);
      };
      ws.onmessage = (msg) => {
        let envelope: WsEnvelope;
        try {
          envelope = JSON.parse(msg.data as string) as WsEnvelope;
        } catch {
          return;
        }
        for (const [listener, { events }] of listenersRef.current) {
          if (events === "*" || events.includes(envelope.event)) {
            listener(envelope);
          }
        }
      };
      ws.onclose = () => {
        setConnected(false);
        scheduleReconnect();
      };
      ws.onerror = () => {
        ws?.close();
      };
    };

    const scheduleReconnect = () => {
      if (closed) return;
      const backoff = Math.min(30_000, 1000 * 2 ** retryRef.current);
      retryRef.current += 1;
      reconnectTimer = window.setTimeout(connect, backoff);
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  const subscribe = useCallback((events: WsEventName[] | "*", listener: Listener) => {
    listenersRef.current.set(listener, { events });
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const value = useMemo(() => ({ subscribe, connected }), [subscribe, connected]);

  return <WsContext.Provider value={value}>{children}</WsContext.Provider>;
}
