"""Estado em memória: sessões vivas (host_id → writer) e eventos do
bankwatch aguardando o operador."""

import asyncio

# host_id → fila de tarefas pendentes p/ o implant puxar no check-in
task_queues: dict[int, asyncio.Queue] = {}

# host_id → callback de notificação (WS do operador, B3)
ui_listeners: set = set()

# evento global: algo mudou (novo implant, evento quente) → UI recarrega
ui_event: asyncio.Event = asyncio.Event()


def get_queue(host_id: int) -> asyncio.Queue:
    if host_id not in task_queues:
        task_queues[host_id] = asyncio.Queue()
    return task_queues[host_id]
