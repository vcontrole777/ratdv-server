#!/usr/bin/env bash
# Deploy do ratdv-server em VPS Linux (Ubuntu/Debian).
# Uso (da sua máquina): ./deploy.sh <user>@<ip-da-vps>
#
# Instala: Python 3 + venv, copia server/, cria serviço systemd
# (listener :4444 + API :8443, restart on boot).
set -e

TARGET="${1:?uso: ./deploy.sh user@ip}"
REMOTE_DIR="/opt/ratdv"

echo "=== deploy ratdv-server → $TARGET:$REMOTE_DIR ==="

# 1. dependências na VPS
ssh "$TARGET" "apt-get update -qq && apt-get install -y -qq python3 python3-venv python3-pip >/dev/null && echo deps ok"

# 2. copia o código
ssh "$TARGET" "mkdir -p $REMOTE_DIR"
rsync -a --exclude '.venv' --exclude '__pycache__' --exclude 'data' \
      --exclude 'client' --exclude '.git' \
      ./server/ "$TARGET:$REMOTE_DIR/server/"

# 3. venv + deps na VPS
ssh "$TARGET" "cd $REMOTE_DIR && python3 -m venv .venv && \
  .venv/bin/pip install --quiet fastapi 'uvicorn[standard]' websockets && echo venv ok"

# 4. conf da campanha (edite tokens na VPS depois de mudar)
ssh "$TARGET" "grep -q CAMPAIGNS $REMOTE_DIR/server/listener.py && \
  echo 'conf: edite CAMPAIGNS em server/listener.py p/ suas campanhas' || true"

# 5. serviço systemd
ssh "$TARGET" "cat > /etc/systemd/system/ratdv.service << 'EOF'
[Unit]
Description=ratdv-server (listener XOR + API)
After=network.target

[Service]
WorkingDirectory=$REMOTE_DIR
ExecStart=$REMOTE_DIR/.venv/bin/python -m uvicorn server.main:app --host 0.0.0.0 --port 8443
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable --now ratdv && echo 'serviço ativo'"

# 6. firewall (se ufw ativo)
ssh "$TARGET" "which ufw >/dev/null && ufw allow 4444/tcp && ufw allow 8443/tcp || echo 'ufw ausente — libere 4444/8443 no painel da VPS'"

echo ""
echo "=== pronto ==="
echo "listener XOR : ${TARGET##*@}:4444"
echo "API/UI       : http://${TARGET##*@}:8443/api/health"
echo "próximo: build-campaign.ps1 -Campanha X -Token Y -Host2 <IP-da-VPS>"
