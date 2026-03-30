#!/bin/bash
# Hibacu — EC2 Setup Script
# Run this on a fresh EC2 instance or to fix deployment issues

set -e

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${CYAN}╔══════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║   Hibacu EC2 Setup Script                ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════╝${NC}"

PROJECT_DIR="/home/ubuntu/Hibacu"
DB_PASSWORD="hibacupassword"

# ----------------------------------------
# 1. System Dependencies
# ----------------------------------------
echo -e "\n${YELLOW}▸ Installing system dependencies...${NC}"

sudo apt-get update -qq
sudo apt-get install -y curl wget git nginx certbot python3-certbot-nginx

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
sudo apt-get install -y postgresql postgresql-contrib redis-server

# Start services
sudo systemctl enable postgresql redis-server nginx
sudo systemctl start postgresql redis-server

# ----------------------------------------
# 2. PostgreSQL Setup
# ----------------------------------------
echo -e "\n${YELLOW}▸ Setting up PostgreSQL...${NC}"

sudo -u postgres psql -c "CREATE USER hibacu WITH PASSWORD '$DB_PASSWORD';" 2>/dev/null || true
sudo -u postgres psql -c "ALTER USER hibacu WITH PASSWORD '$DB_PASSWORD';" 2>/dev/null || true
sudo -u postgres psql -c "CREATE DATABASE hibacu OWNER hibacu;" 2>/dev/null || true
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE hibacu TO hibacu;" 2>/dev/null || true

echo -e "${GREEN}✓ PostgreSQL configured${NC}"

# ----------------------------------------
# 3. Backend Setup
# ----------------------------------------
echo -e "\n${YELLOW}▸ Setting up backend...${NC}"

cd $PROJECT_DIR/backend

# Create virtual environment
python3 -m venv venv 2>/dev/null || true
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt --quiet

# Create .env if not exists
if [ ! -f .env ]; then
    cp .env.example .env
fi

# Fix .env with correct password
sed -i 's|DATABASE_URL=postgresql://hibacu:@|DATABASE_URL=postgresql://hibacu:hibacupassword@|' .env
sed -i 's|DATABASE_URL=postgresql://hibacu:[^@]*@localhost|DATABASE_URL=postgresql://hibacu:hibacupassword@localhost|' .env

# Update CORS
sed -i 's|CORS_ORIGINS=.*|CORS_ORIGINS=http://localhost:3000,https://app.hibacu.com,https://api.hibacu.com|' .env

# Update alembic.ini
sed -i 's|sqlalchemy.url = .*|sqlalchemy.url = postgresql://hibacu:hibacupassword@localhost:5432/hibacu|' alembic.ini

# Run migrations
export PYTHONPATH=.
alembic stamp 005_add_church_id_multi_tenancy 2>/dev/null || true

# Initialize DB
python -m app.scripts.init_db

echo -e "${GREEN}✓ Backend configured${NC}"

# ----------------------------------------
# 4. Frontend Setup
# ----------------------------------------
echo -e "\n${YELLOW}▸ Setting up frontend...${NC}"

cd $PROJECT_DIR/frontend

# Create .env.local
echo "NEXT_PUBLIC_API_URL=https://api.hibacu.com" > .env.local

# Install and build
npm install
npm run build

echo -e "${GREEN}✓ Frontend configured${NC}"

# ----------------------------------------
# 5. SSL Certificates
# ----------------------------------------
echo -e "\n${YELLOW}▸ Setting up SSL certificates...${NC}"

# Create a temporary nginx config for certbot
sudo bash -c 'cat > /etc/nginx/sites-available/temp.conf << NGINXEOF
server {
    listen 80;
    server_name app.hibacu.com api.hibacu.com;
    location / { proxy_pass http://localhost:3000; }
}
NGINXEOF'

sudo ln -sf /etc/nginx/sites-available/temp.conf /etc/nginx/sites-enabled/
sudo systemctl restart nginx

# Get SSL certificates
sudo certbot --nginx -d app.hibacu.com -d api.hibacu.com --non-interactive --agree-tos -m admin@hibacu.com || {
    echo -e "${YELLOW}⚠️  SSL certbot failed - you may need to configure manually${NC}"
}

# Restore our nginx config
sudo cp $PROJECT_DIR/nginx/hibacu.conf /etc/nginx/sites-available/hibacu.conf

# Update SSL paths to use existing cert if needed
if [ -f /etc/letsencrypt/live/app.hibacu.com/fullchain.pem ]; then
    sudo sed -i 's|/etc/letsencrypt/live/api.hibacu.com/|/etc/letsencrypt/live/app.hibacu.com/|g' /etc/nginx/sites-available/hibacu.conf
fi

sudo rm -f /etc/nginx/sites-enabled/temp.conf
sudo ln -sf /etc/nginx/sites-available/hibacu.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl restart nginx

echo -e "${GREEN}✓ SSL configured${NC}"

# ----------------------------------------
# 6. Systemd Services
# ----------------------------------------
echo -e "\n${YELLOW}▸ Setting up systemd services...${NC}"

# Fix gunicorn permissions
sudo mkdir -p /var/log/hibacu
sudo chown -R ubuntu:ubuntu /var/log/hibacu

# Copy and enable services
sudo cp $PROJECT_DIR/systemd/*.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable hibacu-backend hibacu-frontend
sudo systemctl restart hibacu-backend hibacu-frontend

echo -e "${GREEN}✓ Services enabled${NC}"

# ----------------------------------------
# 7. Verification
# ----------------------------------------
echo -e "\n${YELLOW}▸ Verifying setup...${NC}"

sleep 3

# Check services
BACKEND_OK=false
FRONTEND_OK=false
NGINX_OK=false

if systemctl is-active --quiet hibacu-backend; then
    echo -e "${GREEN}✓ Backend running${NC}"
    BACKEND_OK=true
else
    echo -e "${RED}✗ Backend failed${NC}"
fi

if systemctl is-active --quiet hibacu-frontend; then
    echo -e "${GREEN}✓ Frontend running${NC}"
    FRONTEND_OK=true
else
    echo -e "${RED}✗ Frontend failed${NC}"
fi

if systemctl is-active --quiet nginx; then
    echo -e "${GREEN}✓ Nginx running${NC}"
    NGINX_OK=true
else
    echo -e "${RED}✗ Nginx failed${NC}"
fi

# Test endpoints
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Backend API responding${NC}"
else
    echo -e "${YELLOW}⚠️  Backend API not responding (check logs)${NC}"
fi

if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Frontend responding${NC}"
else
    echo -e "${YELLOW}⚠️  Frontend not responding (check logs)${NC}"
fi

echo -e "\n${CYAN}╔══════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║   Setup Complete!                          ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════╝${NC}"
echo ""
echo "Access the application at:"
echo "  - Frontend: https://app.hibacu.com"
echo "  - API Docs: https://api.hibacu.com/docs"
echo ""
echo "Service commands:"
echo "  sudo systemctl status hibacu-backend"
echo "  sudo systemctl status hibacu-frontend"
echo "  sudo systemctl restart hibacu-backend hibacu-frontend"
echo ""
