/* WS do operador: eventos do server em tempo real.
 * B3 v1: notifica updates (novo host, task done) — o terminal deixa
 * de fazer poll e escuta aqui. */

type Listener = (payload: unknown) => void;

let ws: WebSocket | null = null;
let listeners = new Set<Listener>();
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function connect() {
  ws = new WebSocket("ws://5.161.160.115:8443/api/ws");
  ws.onopen = () => {};
  ws.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data);
      listeners.forEach((l) => l(data));
    } catch {
      /* ignora */
    }
  };
  ws.onclose = () => {
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 2000);
  };
  ws.onerror = () => ws?.close();
}

export function connectEvents(): void {
  if (!ws || ws.readyState === WebSocket.CLOSED) connect();
}

export function onEvent(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
