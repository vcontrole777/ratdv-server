import { DockviewReact, DockviewReadyEvent, PanelParameters } from "dockview";
import "dockview/dist/styles/dockview.css";
import { useState } from "react";
import { Host } from "@/api";
import { HostsView } from "./workspace/hosts";
import { TerminalView } from "./workspace/terminal";
import { VncView } from "./workspace/vnc";
import { themeAbyss } from "dockview";

interface HostPanelProps extends PanelParameters { hostId: number }
interface EmptyProps extends PanelParameters {}

const components = {
  hosts: (_p: EmptyProps) => <HostsView onUse={(h) => useCanvaState.openHost(h)} />,
  terminal: (p: HostPanelProps) => <TerminalView hostId={p.params.hostId} />,
  vnc: (p: HostPanelProps) => <VncView hostId={p.params.hostId} />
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
    // abre terminal + vnc do host (dock split)
    const termId = `term-${h.id}`;
    const vncId = `vnc-${h.id}`;
    if (!api.getPanel(termId)) {
      api.addPanel({
        id: termId, component: "terminal",
        title: `host${h.id} — ${h.host}`, params: { hostId: h.id }
      });
    }
    if (!api.getPanel(vncId)) {
      api.addPanel({
        id: vncId, component: "vnc",
        title: `vnc ${h.id}`, params: { hostId: h.id },
        position: { direction: "right", referencePanel: termId }
      });
    }
    api.getPanel(termId)?.focus();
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
