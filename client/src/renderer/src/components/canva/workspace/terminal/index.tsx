import { useState, useEffect, useRef } from "react";
import { api } from "@/api";

export function TerminalView({ hostId }: { hostId: number }) {
  const [lines, setLines] = useState<string[]>([]);
  const [cmd, setCmd] = useState("");
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    boxRef.current?.scrollTo(0, boxRef.current.scrollHeight);
  }, [lines]);

  useEffect(() => {
    // histórico das tarefas anteriores deste host
    api.tasks(hostId).then((tasks) => {
      const hist: string[] = [];
      for (const t of tasks.slice().reverse()) {
        hist.push(`> ${t.command}`);
        if (t.result) hist.push(t.result.replace(/\r\n/g, "\n").trimEnd());
      }
      setLines(hist);
    });
  }, [hostId]);

  const run = async () => {
    const c = cmd.trim();
    if (!c || busy) return;
    setBusy(true);
    setLines((l) => [...l, `> ${c}`]);
    setCmd("");
    try {
      await api.createTask(hostId, c);
      // poll do resultado (WS chega na B3)
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const tasks = await api.tasks(hostId);
        const mine = tasks.find(
          (t) => t.command === c && t.status === "done"
        );
        if (mine?.result != null) {
          setLines((l) => [
            ...l,
            ...mine.result.replace(/\r\n/g, "\n").trimEnd().split("\n")
          ]);
          break;
        }
      }
    } catch (e) {
      setLines((l) => [...l, `erro: ${String(e)}`]);
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col h-full">
      <div ref={boxRef}
           className="flex-1 overflow-auto p-3 font-mono text-xs
                      whitespace-pre-wrap text-[var(--text)]">
        {lines.map((l, i) => (
          <div key={i} className={l.startsWith(">") ? "text-[var(--accent)]" : ""}>
            {l}
          </div>
        ))}
        {busy && <div className="text-[var(--muted)]">...</div>}
      </div>
      <div className="border-t border-[var(--border)] p-2 flex gap-2">
        <span className="text-[var(--ok)] font-mono text-xs self-center">
          host{hostId}&nbsp;$
        </span>
        <input
          className="flex-1 bg-transparent outline-none font-mono text-xs
                     text-[var(--text)]"
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="EXEC|echo ... · SYSINFO · PS_LIST · FS_LIST|C:\\"
          autoFocus
        />
      </div>
    </div>
  );
}
