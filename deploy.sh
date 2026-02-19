#!/bin/bash
# ============================================================
# Camp Registration — Deploy Script for Hostinger VPS
# Domain: camp.dbwetek.com
# ============================================================

set -e

DOMAIN="camp.dbwetek.com"
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
NGINX_CONF="/etc/nginx/sites-available/${DOMAIN}"
NGINX_LINK="/etc/nginx/sites-enabled/${DOMAIN}"
CERTBOT_WEBROOT="/var/www/certbot"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}"
echo "  ⛺  Camp Registration — Production Deploy"
echo "  ═══════════════════════════════════════════"
echo -e "${NC}"

# ── Check root ──────────────────────────────────────────────
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}✗ Please run as root: sudo bash deploy.sh${NC}"
    exit 1
fi

# ── Step 1: Install dependencies ────────────────────────────
echo -e "${YELLOW}[1/6] Installing system dependencies...${NC}"

if ! command -v docker &> /dev/null; then
    echo "  → Installing Docker..."
    curl -fsSL https://get.docker.com | sh
    systemctl enable docker
    systemctl start docker
    echo -e "${GREEN}  ✓ Docker installed${NC}"
else
    echo -e "${GREEN}  ✓ Docker already installed${NC}"
fi

if ! command -v docker compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "  → Installing Docker Compose plugin..."
    apt-get install -y docker-compose-plugin 2>/dev/null || true
fi

if ! command -v nginx &> /dev/null; then
    echo "  → Installing Nginx..."
    apt-get update -qq
    apt-get install -y -qq nginx
    systemctl enable nginx
    echo -e "${GREEN}  ✓ Nginx installed${NC}"
else
    echo -e "${GREEN}  ✓ Nginx already installed${NC}"
fi

if ! command -v certbot &> /dev/null; then
    echo "  → Installing Certbot..."
    apt-get install -y -qq certbot python3-certbot-nginx
    echo -e "${GREEN}  ✓ Certbot installed${NC}"
else
    echo -e "${GREEN}  ✓ Certbot already installed${NC}"
fi

# ── Step 2: DNS check ───────────────────────────────────────
echo -e "${YELLOW}[2/6] Checking DNS for ${DOMAIN}...${NC}"

SERVER_IP=$(curl -s ifconfig.me)
DNS_IP=$(dig +short ${DOMAIN} 2>/dev/null || echo "")

if [ -z "$DNS_IP" ]; then
    echo -e "${RED}  ✗ DNS not configured for ${DOMAIN}${NC}"
    echo -e "  ${CYAN}→ Add an A record in Hostinger DNS:${NC}"
    echo -e "    Type: A"
    echo -e "    Name: camp"
    echo -e "    Value: ${SERVER_IP}"
    echo -e "    TTL: 3600"
    echo ""
    read -p "  Press Enter after adding DNS record (or Ctrl+C to abort)..."
else
    echo -e "${GREEN}  ✓ ${DOMAIN} → ${DNS_IP}${NC}"
    if [ "$DNS_IP" != "$SERVER_IP" ]; then
        echo -e "${YELLOW}  ⚠ DNS points to ${DNS_IP} but this server is ${SERVER_IP}${NC}"
        echo -e "  Make sure the A record points to ${SERVER_IP}"
        read -p "  Continue anyway? (y/N): " confirm
        [ "$confirm" != "y" ] && exit 1
    fi
fi

# ── Step 3: Build & start Docker containers ─────────────────
echo -e "${YELLOW}[3/6] Building and starting Docker containers...${NC}"

cd "$APP_DIR"
docker compose -f docker-compose.prod.yml down 2>/dev/null || true
docker compose -f docker-compose.prod.yml up -d --build

echo -e "${GREEN}  ✓ Containers running${NC}"
echo "    → Backend:  127.0.0.1:8002 (localhost only)"
echo "    → Frontend: 127.0.0.1:3002 (localhost only)"

# Wait for services to be ready
echo "  → Waiting for services to start..."
sleep 5

# Health check
if curl -s http://127.0.0.1:8002/api/health > /dev/null 2>&1; then
    echo -e "${GREEN}  ✓ Backend healthy${NC}"
else
    echo -e "${YELLOW}  ⚠ Backend not responding yet — may need a few more seconds${NC}"
fi

# ── Step 4: Configure Nginx ─────────────────────────────────
echo -e "${YELLOW}[4/6] Configuring Nginx...${NC}"

# Create sites dirs if needed
mkdir -p /etc/nginx/sites-available /etc/nginx/sites-enabled

# Check if nginx.conf includes sites-enabled
if ! grep -q "sites-enabled" /etc/nginx/nginx.conf; then
    # Add include directive inside the http block
    sed -i '/http {/a\    include /etc/nginx/sites-enabled/*;' /etc/nginx/nginx.conf
    echo -e "${GREEN}  ✓ Added sites-enabled include to nginx.conf${NC}"
fi

# Install initial HTTP-only config (for SSL cert generation)
cat > "${NGINX_CONF}" <<'HTTPCONF'
server {
    listen 80;
    listen [::]:80;
    server_name camp.dbwetek.com;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
HTTPCONF

# Enable the site
ln -sf "${NGINX_CONF}" "${NGINX_LINK}"

# Remove default site if it conflicts
if [ -f /etc/nginx/sites-enabled/default ]; then
    echo -e "  → Default nginx site found (keeping it)"
fi

# Test and reload
nginx -t 2>&1
systemctl reload nginx
echo -e "${GREEN}  ✓ Nginx configured and running (HTTP)${NC}"

# ── Step 5: SSL Certificate ─────────────────────────────────
echo -e "${YELLOW}[5/6] Setting up SSL certificate...${NC}"

mkdir -p "${CERTBOT_WEBROOT}"

if [ -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]; then
    echo -e "${GREEN}  ✓ SSL certificate already exists${NC}"
else
    echo "  → Requesting certificate from Let's Encrypt..."
    certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos --email admin@dbwetek.com --redirect
    echo -e "${GREEN}  ✓ SSL certificate installed${NC}"
fi

# Now install the full HTTPS nginx config
cp "${APP_DIR}/nginx/camp.dbwetek.com.conf" "${NGINX_CONF}"
nginx -t 2>&1
systemctl reload nginx
echo -e "${GREEN}  ✓ HTTPS enabled${NC}"

# ── Step 6: Setup auto-renewal ───────────────────────────────
echo -e "${YELLOW}[6/6] Setting up certificate auto-renewal...${NC}"

# Add cron job for cert renewal if not exists
if ! crontab -l 2>/dev/null | grep -q "certbot renew"; then
    (crontab -l 2>/dev/null; echo "0 3 * * * certbot renew --quiet --post-hook 'systemctl reload nginx'") | crontab -
    echo -e "${GREEN}  ✓ Auto-renewal cron job added (daily at 3 AM)${NC}"
else
    echo -e "${GREEN}  ✓ Auto-renewal already configured${NC}"
fi

# ── Done! ────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
echo -e "${GREEN}  ✓ Camp Registration deployed successfully!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
echo ""
echo -e "  ${CYAN}🌐 Registration Form:${NC}  https://${DOMAIN}"
echo -e "  ${CYAN}🔧 Admin Dashboard:${NC}   https://${DOMAIN}/admin"
echo -e "  ${CYAN}📡 API Docs:${NC}          https://${DOMAIN}/api/docs"
echo ""
echo -e "  ${YELLOW}Docker commands:${NC}"
echo "    docker compose -f docker-compose.prod.yml logs -f"
echo "    docker compose -f docker-compose.prod.yml restart"
echo "    docker compose -f docker-compose.prod.yml down"
echo ""
