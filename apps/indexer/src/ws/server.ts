import { WebSocketServer, WebSocket } from "ws";
import type { WsEnvelope, WsEventName } from "@bazaarfi/shared";
import { WS_PORT } from "../env";

let wss: WebSocketServer | null = null;

export function startWsServer(): void {
  wss = new WebSocketServer({ port: WS_PORT });
  wss.on("connection", (socket) => {
    socket.on("error", () => socket.terminate());
  });
  console.log(`[ws] realtime server listening on :${WS_PORT}`);
}

export function broadcast<T>(event: WsEventName, data: T): void {
  if (!wss) return;
  const envelope: WsEnvelope<T> = { event, data, ts: Date.now() };
  const payload = JSON.stringify(envelope);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
