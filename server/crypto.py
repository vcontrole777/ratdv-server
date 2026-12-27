"""Cifra XOR keystream-256 — idêntica ao proto.c (rat-dv) e crypt.nim
(rat-nim). A chave default "rat-dv-default" deve bater byte a byte."""

DEFAULT_KEY = b"rat-dv-default"


def _keystream() -> bytes:
    ks = bytearray(256)
    klen = len(DEFAULT_KEY)
    for i in range(256):
        k = DEFAULT_KEY[i % klen]
        r = (i * 197 + klen * 31 + (i >> 2)) & 0xFF
        ks[i] = k ^ r
    return bytes(ks)


_KS = _keystream()


def crypt_buf(data: bytes) -> bytes:
    """XOR simétrico com keystream-256."""
    return bytes(b ^ _KS[i & 0xFF] for i, b in enumerate(data))


def read_frame(sock_file) -> bytes | None:
    """Lê um quadro cifrado: 4B big-endian length + payload.
    None = conexão fechada/quadro inválido."""
    import struct
    hdr = sock_file.recv(4)
    if len(hdr) < 4:
        return None
    (ln,) = struct.unpack(">I", hdr)
    if ln == 0 or ln > 64 * 1024 * 1024:
        return None
    payload = b""
    while len(payload) < ln:
        chunk = sock_file.recv(ln - len(payload))
        if not chunk:
            return None
        payload += chunk
    return crypt_buf(payload)


def send_frame(sock, data: bytes) -> bool:
    """Envia quadro cifrado (socket síncrono)."""
    import struct
    sock.sendall(struct.pack(">I", len(data)) + crypt_buf(data))
    return True


async def send_frame_async(writer, data: bytes) -> None:
    """Envia quadro cifrado (asyncio StreamWriter)."""
    import struct
    writer.write(struct.pack(">I", len(data)) + crypt_buf(data))
    await writer.drain()
