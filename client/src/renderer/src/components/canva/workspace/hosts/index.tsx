import { useState, useEffect } from "react";
import { api, Host } from "@/api";

export function HostsView({ onUse }: { onUse: (host: Host) => void }) {
  const [hosts, setHosts] = useState<Host[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    const load = () => api.hosts().then((h) => alive && setHosts(h))
      .catch((e) => alive && setErr(String(e)));
    load();
    const t = setInterval(load, 3000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <div className="p-3 overflow-auto h-full">
      <div className="text-[var(--muted)] mb-2 text-xs">
        implants registrados — atualiza a cada 3s
      </div>
      {err && <div className="text-[var(--err)] text-xs">{err}</div>}
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
            <th className="py-1 pr-3">id</th>
            <th className="py-1 pr-3">campanha</th>
            <th className="py-1 pr-3">host</th>
            <th className="py-1 pr-3">usuário</th>
            <th className="py-1 pr-3">hw</th>
            <th className="py-1 pr-3">último visto</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {hosts.map((h) => (
            <tr key={h.id} className="border-b border-[var(--border)] hover:bg-[var(--panel)]">
              <td className="py-1 pr-3">{h.id}</td>
              <td className="py-1 pr-3 text-[var(--accent)]">{h.campaign}</td>
              <td className="py-1 pr-3">{h.host}</td>
              <td className="py-1 pr-3">{h.user}</td>
              <td className="py-1 pr-3 font-mono text-[var(--muted)]">{h.hw}</td>
              <td className="py-1 pr-3 text-[var(--muted)]">{h.last_seen}</td>
              <td className="py-1">
                <button
                  className="px-2 py-0.5 rounded bg-[var(--panel)] border border-[var(--border)]
                             hover:border-[var(--accent)] text-[var(--accent)]"
                  onClick={() => onUse(h)}
                >
                  abrir
                </button>
              </td>
            </tr>
          ))}
          {hosts.length === 0 && !err && (
            <tr><td colSpan={7} className="py-3 text-[var(--muted)]">
              nenhum implant conectou ainda — rode o cliente apontando para :4444
            </td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
