import { DockviewReact, DockviewReadyEvent, PanelParameters } from "dockview";
import "dockview/dist/styles/dockview.css";
import { useState } from "react";
import { Host } from "@/api";
import { HostsView } from "./workspace/hosts";
import { TerminalView } from "./workspace/terminal";
import { themeAbyss } from "dockview";

interface HostPanelProps extends PanelParameters { hostId: number }
interface EmptyProps extends PanelParameters {}

const components = {
  hosts: (_p: EmptyProps) => <HostsView onUse={(h) => useCanvaState.openHost(h)} />,
  terminal: (p: HostPanelProps) => <TerminalView hostId={p.params.hostId} />
};

// ponte simples entre a tela hosts e o dockview (estado global mínimo)
let _addHostTab: ((h: Host) => void) | null = null;
export const useCanvaState = {
  openHost: (h: Host) => _addHostTab?.(h)
};

export default function Canva() {
  const [api, setApi] = useState<DockviewReadyEvent["api"] | null>(null);
  const [nextId, setNextId] = useState(1);

  _addHostTab = (h: Host) => {
    if (!api) return;
    const panelId = `term-${h.id}`;
    if (api.getPanel(panelId)) {
      api.getPanel(panelId)!.focus();
      return;
    }
    api.addPanel({
      id: panelId,
      component: "terminal",
      title: `host${h.id} — ${h.host}`,
      params: { hostId: h.id }
    });
  };

  const onReady = (e: DockviewReadyEvent) => {
    setApi(e.api);
    e.api.addPanel({
      id: "hosts",
      component: "hosts",
      title: "hosts"
    });
  };

  return (
    <div className="h-full w-full">
      <DockviewReact
        onReady={onReady}
        components={components}
        theme={themeAbyss}
        className="h-full"
      />
    </div>
  );
}
