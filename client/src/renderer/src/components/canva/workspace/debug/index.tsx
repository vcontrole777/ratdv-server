import { useEffect, useRef, useState } from "react";
import { api } from "@/api";

interface VncState {
  existe: boolean;
  requested_until_restam_s?: number;
  active?: boolean;
  hidden?: boolean;
  stop_pending?: boolean;
  frames_na_fila?: number;
  input_na_fila?: number;
}

export function DebugView({ hostId }: { hostId: number }) {
  const [state, setState] = useState<VncState | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const logRef = useRef<string[]>([]);
  const add = (m: string) => {
    const line = `${new Date().toLocaleTimeString()} ${m}`;
    logRef.current = [line, ...logRef.current].slice(0, 60);
    setLog([...logRef.current]);
  };

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const s = await api.vncState(hostId);
        if (alive) setState(s as VncState);
      } catch (e) {
        if (alive) setState({ existe: false });
      }
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => { alive = false; clearInterval(iv); };
  }, [hostId]);

  // captura o log do console do renderer (frames do VNC etc.)
  useEffect(() => {
    const orig = { log: console.log, warn: console.warn, info: console.info };
    const push = (tag: string) => (...args: unknown[]) => {
      add(`${tag} ${args.map(String).join(" ").slice(0, 120)}`);
      (orig as Record<string, (...a: unknown[]) => void>)[tag]?.(...args);
    };
    console.log = push("log");
    console.warn = push("warn");
    console.info = push("info");
    return () => { console.log = orig.log; console.warn = orig.warn; console.info = orig.info; };
  }, []);

  return (
    <div className="h-full overflow-auto p-3 text-xs font-mono space-y-3">
      <div className="text-[var(--accent)]">debug — host {hostId}</div>
      <div className="border border-[var(--border)] rounded p-2">
        <div className="text-[var(--muted)] mb-1">canal VNC (server)</div>
        {state?.existe ? (
          <div className="space-y-0.5">
            <div>ativo: {String(state.active)} | oculto: {String(state.hidden)}</div>
            <div>TTL restante: {state.requested_until_restam_s}s</div>
            <div>stop pendente: {String(state.stop_pending)}</div>
            <div>frames na fila: {state.frames_na_fila} | input: {state.input_na_fila}</div>
          </div>
        ) : <div className="text-[var(--muted)]">canal não solicitado</div>}
      </div>
      <div className="border border-[var(--border)] rounded p-2">
        <div className="text-[var(--muted)] mb-1">log do renderer</div>
        {log.map((l, i) => <div key={i} className={i === 0 ? "text-[var(--accent)]" : ""}>{l}</div>)}
      </div>
    </div>
  );
}
