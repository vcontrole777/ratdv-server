"""Proxy VNC: WebSocket do operador <-> modo STREAM do implant.

Modelo PERSISTENTE: o operador pede vnc_request(host_id) (botão conectar).
O flag fica ativo por 10 min. O listener, em cada reconexão do implante,
verifica o flag e ativa o modo STREAM imediatamente — o implante entra
em streaming e os frames empilham. O WS do operador consome quando
aberto. Sem dependência de timing.
"""

import asyncio
import json
import time
import struct

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

# host_id -> {"requested_until": float, "frames": asyncio.Queue,
#             "input": asyncio.Queue, "active": bool}
_vnc: dict[int, dict] = {}

VNC_TTL = 600  # 10 min


def vnc_request(host_id: int, hidden: bool = False) -> bool:
    """Operador pede VNC. O listener ativa o modo na próxima conexão.
    NÃO reseta o dict se já existe (dois painéis — default e oculto —
    compartilham o canal; a troca de modo é via WS msg t=mode)."""
    v = _vnc.get(host_id)
    if v and v["requested_until"] > time.time():
        # já há pedido ativo: renova o TTL e re-arma o gatilho (o
        # dedicado pode ter morrido — o listener re-manda o STREAM),
        # mas mantém as filas (o viewer conectado não perde frames)
        v["requested_until"] = time.time() + VNC_TTL
        v["active"] = False
        v["hidden"] = hidden
        return True
    _vnc[host_id] = {
        "requested_until": time.time() + VNC_TTL,
        "frames": asyncio.Queue(),
        "input": asyncio.Queue(),
        "active": False,
        "hidden": hidden,
    }
    return True


def vnc_hidden(host_id: int) -> bool:
    v = _vnc.get(host_id)
    return bool(v and v.get("hidden"))


def vnc_stop(host_id: int) -> None:
    _vnc.pop(host_id, None)


def vnc_requested(host_id: int) -> bool:
    v = _vnc.get(host_id)
    return bool(v and v["requested_until"] > time.time())


def vnc_active(host_id: int) -> bool:
    v = _vnc.get(host_id)
    return bool(v and v.get("active"))


def vnc_activate(host_id: int) -> None:
    """Listener ativa o modo (implante conectado e STREAM enviado)."""
    v = _vnc.get(host_id)
    if v:
        v["active"] = True


def vnc_deactivate(host_id: int) -> None:
    v = _vnc.get(host_id)
    if v:
        was_active = v["active"]
        v["active"] = False
        # viewer fechou com stream ativo: 'S' ao implant (uma vez só)
        if was_active:
            v["stop_pending"] = True

def vnc_stop_pending(host_id: int) -> bool:
    v = _vnc.get(host_id)
    return bool(v and v.get("stop_pending"))

def vnc_clear_stop(host_id: int) -> None:
    v = _vnc.get(host_id)
    if v:
        v["stop_pending"] = False


def vnc_push_frame(host_id: int, frame: bytes) -> None:
    v = _vnc.get(host_id)
    if v and v["frames"].qsize() < 30:
        v["frames"].put_nowait(frame)


def vnc_pop_input(host_id: int) -> bytes | None:
    v = _vnc.get(host_id)
    if v:
        try:
            return v["input"].get_nowait()
        except asyncio.QueueEmpty:
            return None
    return None


def vnc_push_input(host_id: int, data: bytes) -> None:
    v = _vnc.get(host_id)
    if v:
        v["input"].put_nowait(data)


# writers dedicados por host: {"default": writer|None, "hidden": writer|None}
_writers: dict[int, dict] = {}


def vnc_bind_writer(host_id: int, writer, hidden: bool) -> None:
    w = _writers.setdefault(host_id, {"default": None, "hidden": None})
    w["hidden" if hidden else "default"] = writer


def vnc_unbind_writer(host_id: int, writer) -> None:
    w = _writers.get(host_id)
    if not w:
        return
    for k in ("default", "hidden"):
        if w[k] is writer:
            w[k] = None


def vnc_writer(host_id: int, hidden: bool):
    w = _writers.get(host_id)
    if not w:
        return None
    return w["hidden" if hidden else "default"]


def vnc_state(host_id: int) -> dict:
    """Estado do canal VNC (debug do painel): TTL, active, hidden,
    fila de frames, fila de input, stop pendente."""
    v = _vnc.get(host_id)
    if not v:
        return {"existe": False}
    return {
        "existe": True,
        "requested_until_restam_s": round(
            max(0.0, v["requested_until"] - time.time()), 1),
        "active": v["active"],
        "hidden": v["hidden"],
        "stop_pending": v.get("stop_pending", False),
        "frames_na_fila": v["frames"].qsize(),
        "input_na_fila": v["input"].qsize(),
    }


def register_vnc_routes(app: FastAPI) -> None:
    @app.get("/api/vnc-state/{host_id}")
    def vnc_state_route(host_id: int):
        return vnc_state(host_id)

    @app.websocket("/api/vnc/{host_id}")
    async def vnc_ws(websocket: WebSocket, host_id: int):
        await websocket.accept()
        if not vnc_requested(host_id):
            await websocket.send_json({"error": "VNC nao solicitado"})
            await websocket.close()
            return
        # activate é papel do LISTENER (após mandar STREAM) — se o WS
        # ativar, o listener pula o envio do STREAM (check !active)
        try:
            loop = asyncio.get_event_loop()
            send_task = loop.create_task(_pump(websocket, host_id))
            try:
                while True:
                    raw = await websocket.receive()
                    if "bytes" in raw:
                        # input cru do painel: M(1)+x(4)+y(4)+btn(4)+fl(4)
                        # ou K(1)+vk(2)+kf(2)+down(1)
                        data = raw["bytes"]
                        if data and data[0:1] == b"M" and len(data) >= 17:
                            vnc_push_input(host_id, data)
                        elif data and data[0:1] == b"K" and len(data) >= 6:
                            vnc_push_input(host_id, data)
                        continue
                    elif raw.get("type") == "websocket.disconnect":
                        break
                    if "text" in raw:
                        msg = json.loads(raw["text"])
                        t = msg.get("t")
                        if t == "mode":
                            v = _vnc.get(host_id)
                            if v:
                                v["hidden"] = bool(msg.get("hidden"))
                                v["active"] = False   # listener re-manda STREAM
                            continue
                        if t == "m":
                            import struct
                            x, y = int(msg.get("x", 0)), int(msg.get("y", 0))
                            btn = int(msg.get("btn", 0))
                            fl = int(msg.get("fl", 0))
                            vnc_push_input(host_id,
                                b"M" + struct.pack(">iiII", x, y, btn, fl))
                        elif t == "k":
                            import struct
                            vk = int(msg.get("vk", 0))
                            fl = int(msg.get("fl", 0))
                            down = 1 if msg.get("down") else 0
                            vnc_push_input(host_id,
                                b"K" + struct.pack(">HHB", vk, fl, down))
            except (WebSocketDisconnect, Exception) as e:
                # WebSocketDisconnect (fastapi) e WebSocketDisconnected
                # (starlette) ambos = cliente fechou
                pass
            finally:
                send_task.cancel()
        finally:
            vnc_deactivate(host_id)   # mantém requested (TTL)

    async def _pump(ws: WebSocket, host_id: int) -> None:
        v = _vnc.get(host_id)
        n = 0
        hidden = bool(v and v.get("hidden"))
        print(f"[*] VNC pump iniciado host_id={host_id} hidden={hidden}")
        while v and (vnc_active(host_id) or vnc_requested(host_id)):
            # input do operador vai DIRETO ao socket dedicado (se bound)
            try:
                while True:
                    inp = v["input"].get_nowait()
                    w = vnc_writer(host_id, hidden)
                    if w is not None:
                        w.write(struct.pack(">I", len(inp)) + inp)
                        # drain assíncrono do writer dedicado
                        await w.drain()
            except asyncio.QueueEmpty:
                pass
            except Exception:
                pass
            try:
                frame = await asyncio.wait_for(v["frames"].get(), timeout=2.0)
            except asyncio.TimeoutError:
                continue
            try:
                await ws.send_bytes(frame)
                n += 1
                if n <= 3 or n % 50 == 0:
                    print(f"[*] VNC pump: frame {n} ({len(frame)}B)")
            except Exception as e:
                print(f"[*] VNC pump: erro no send: {type(e).__name__}")
                return
