#!/bin/bash
# CodeMap VPS Infrastructure Setup
# Run as: sudo bash /home/cp/code/codemap/setup-infra.sh
set -e

echo "=== Installing packages ==="
apt install -y nginx certbot python3-certbot-nginx apache2-utils

echo "=== Creating basic auth user ==="
echo "Enter password for basic auth (user: chris):"
htpasswd -c /etc/nginx/.htpasswd chris

echo "=== Creating nginx vhost ==="
cat > /etc/nginx/sites-available/codemap << 'NGINX'
server {
    listen 80;
    server_name hotel.chrismdp.com;

    # API write endpoints - skip basic auth, server validates API key
    location ~ ^/api/(activity|thinking|git-commit)$ {
        proxy_pass http://127.0.0.1:5174;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket - needs basic auth + upgrade headers
    location /ws {
        auth_basic "CodeMap";
        auth_basic_user_file /etc/nginx/.htpasswd;

        proxy_pass http://127.0.0.1:5174;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }

    # Everything else (UI, read APIs) - basic auth protected
    location / {
        auth_basic "CodeMap";
        auth_basic_user_file /etc/nginx/.htpasswd;

        proxy_pass http://127.0.0.1:5174;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

echo "=== Enabling site ==="
ln -sf /etc/nginx/sites-available/codemap /etc/nginx/sites-enabled/
nginx -t

echo "=== Creating systemd service ==="
cat > /etc/systemd/system/codemap.service << 'SYSTEMD'
[Unit]
Description=CodeMap Hotel - Claude Code Activity Visualiser
After=network.target

[Service]
Type=simple
User=cp
Group=cp
WorkingDirectory=/home/cp/code/codemap/server
ExecStart=/home/cp/.local/share/fnm/node-versions/v22.22.0/installation/bin/node dist/index.js
Restart=on-failure
RestartSec=5

# Environment
Environment=NODE_ENV=production
Environment=PROJECT_ROOT=/home/cp/vault
Environment=CODEMAP_STATE_FILE=/home/cp/code/codemap/.codemap-state.json
Environment=CODEMAP_API_KEY=924fe0cd125f2e003492a7010658c9794af262355f6b360c4c7781467bab7f87

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=codemap

# Hardening
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/home/cp/code/codemap /home/cp/vault /tmp
PrivateTmp=false

[Install]
WantedBy=multi-user.target
SYSTEMD

echo "=== Starting services ==="
systemctl daemon-reload
systemctl enable codemap
systemctl start codemap
systemctl restart nginx

echo "=== Adding CODEMAP_API_KEY to shell profile ==="
API_KEY="924fe0cd125f2e003492a7010658c9794af262355f6b360c4c7781467bab7f87"
PROFILE="/home/cp/.bashrc"
if ! grep -q CODEMAP_API_KEY "$PROFILE" 2>/dev/null; then
    echo "" >> "$PROFILE"
    echo "# CodeMap API key for hook authentication" >> "$PROFILE"
    echo "export CODEMAP_API_KEY=\"$API_KEY\"" >> "$PROFILE"
    echo "✓ Added CODEMAP_API_KEY to $PROFILE"
else
    echo "✓ CODEMAP_API_KEY already in $PROFILE"
fi

echo "=== Checking status ==="
systemctl status codemap --no-pager
echo ""
echo "=== Next steps ==="
echo "1. Create DNS A record: hotel.chrismdp.com -> $(curl -s ifconfig.me)"
echo "2. Once DNS propagates, run: sudo certbot --nginx -d hotel.chrismdp.com"
echo "3. Test: curl http://localhost:5174/api/health"
echo "4. Source your profile: source ~/.bashrc"
echo ""
echo "API Key: $API_KEY"
