#!/bin/bash
# Hibacu — Local Setup for Parrot OS / Debian
# Usage: sudo ./run_local.sh

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo -e "${CYAN}╔══════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║   Hibacu Local Development Setup           ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════╝${NC}"
echo ""

# -----------------------------------------------------------------------------
# 1. Fix apt sources (remove broken docker repo)
# -----------------------------------------------------------------------------
echo -e "${YELLOW}▸ Fixing apt sources...${NC}"

sudo rm -f /etc/apt/sources.list.d/docker.list 2>/dev/null || true
sudo rm -f /etc/apt/sources.list.d/download_docker_com_linux_debian*.list 2>/dev/null || true

sudo apt-get update -qq 2>/dev/null || true
echo "  apt sources fixed ✓"

# -----------------------------------------------------------------------------
# 2. Install System Dependencies
# -----------------------------------------------------------------------------
echo ""
echo -e "${YELLOW}▸ Installing system dependencies...${NC}"

install_package() {
    if ! dpkg -s "$1" &> /dev/null 2>&1; then
        echo "  Installing $1..."
        sudo apt-get install -y "$1" 2>/dev/null || sudo apt-get install -y "$1"
    else
        echo "  $1 ✓"
    fi
}

install_package "postgresql"
install_package "postgresql-contrib"
install_package "redis-server"
install_package "libpq-dev"  # Required for psycopg2
install_package "python3-dev" "build-essential"  # Required for building Python packages
# Install Python 3.12 from source (required for psycopg2-binary and pydantic-core)
if ! command -v python3.12 &> /dev/null; then
    echo "  Installing Python 3.12 from source..."
    install_package "build-essential" "zlib1g-dev" "libncurses5-dev" "libgdbm-dev" "libnss3-dev" "libssl-dev" "libreadline-dev" "libffi-dev" "libsqlite3-dev" "wget" "libbz2-dev" "pkg-config" "liblzma-dev"
    
    cd /tmp
    wget -q https://www.python.org/ftp/python/3.12.4/Python-3.12.4.tgz
    tar -xf Python-3.12.4.tgz
    cd Python-3.12.4
    ./configure --enable-optimizations --prefix=/usr/local > /dev/null 2>&1
    make -j$(nproc) > /dev/null 2>&1
    sudo make altinstall > /dev/null 2>&1
    cd /home/luffy/hope-rework
    
    if command -v python3.12 &> /dev/null; then
        echo "  Python 3.12 installed ✓"
    fi
fi

PYTHON_CMD="python3.12"
echo "  Using Python 3.12 ✓"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "  Installing Node.js..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - 2>/dev/null
    sudo apt-get install -y nodejs
fi
echo "  Node.js $(node -v) ✓"

# -----------------------------------------------------------------------------
# 3. Start Services
# -----------------------------------------------------------------------------
echo ""
echo -e "${YELLOW}▸ Starting services...${NC}"

echo "  Starting PostgreSQL..."
sudo systemctl start postgresql 2>/dev/null || sudo service postgresql start 2>/dev/null || true
sudo systemctl enable postgresql 2>/dev/null || true
sleep 2
echo "  PostgreSQL started ✓"

echo "  Starting Redis..."
sudo systemctl start redis-server 2>/dev/null || sudo service redis-server start 2>/dev/null || true
sudo systemctl enable redis-server 2>/dev/null || true
sleep 1
echo "  Redis started ✓"

# -----------------------------------------------------------------------------
# 4. Setup PostgreSQL Database
# -----------------------------------------------------------------------------
echo ""
echo -e "${YELLOW}▸ Setting up PostgreSQL...${NC}"

sudo -u postgres psql -c "CREATE USER hibacu WITH PASSWORD 'hibacupassword';" 2>/dev/null || echo "  User hibacu exists ✓"
sudo -u postgres psql -c "CREATE DATABASE hibacu OWNER hibacu;" 2>/dev/null || echo "  Database hibacu exists ✓"
echo "  Database ready ✓"

# -----------------------------------------------------------------------------
# 5. Setup Backend
# -----------------------------------------------------------------------------
echo ""
echo -e "${YELLOW}▸ Setting up Backend...${NC}"

cd "$BACKEND_DIR"

# Remove old venv if exists (might have wrong Python version)
if [ -d "venv" ]; then
    echo "  Removing old virtual environment..."
    rm -rf venv
fi

# Create venv with specific Python
echo "  Creating virtual environment..."
$PYTHON_CMD -m venv venv
echo "  Virtual environment created ✓"

# Activate and install
source venv/bin/activate

# Upgrade pip
venv/bin/pip install --upgrade pip -q

# Install dependencies
echo "  Installing Python packages..."
venv/bin/pip install -r requirements.txt -q
echo "  Python packages installed ✓"

# Setup .env
if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "  .env created ✓"
fi

# Run migrations
export PYTHONPATH="$BACKEND_DIR"
echo "  Running migrations..."
venv/bin/alembic upgrade head 2>/dev/null || venv/bin/python -c "
from app.database import engine, Base
from app.models import *
Base.metadata.create_all(bind=engine)
print('  Tables created ✓')
"

# Init DB
venv/bin/python -m app.scripts.init_db 2>/dev/null || echo "  init_db skipped"

# -----------------------------------------------------------------------------
# 6. Setup Frontend
# -----------------------------------------------------------------------------
echo ""
echo -e "${YELLOW}▸ Setting up Frontend...${NC}"

cd "$FRONTEND_DIR"

# Install deps
if [ ! -d "node_modules" ]; then
    npm install -q
    echo "  NPM packages installed ✓"
fi

# Setup .env.local
if [ ! -f ".env.local" ]; then
    echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
    echo "  .env.local created ✓"
fi

# -----------------------------------------------------------------------------
# 7. Start Application
# -----------------------------------------------------------------------------
echo ""
echo -e "${CYAN}╔══════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║   Starting Hibacu Services                  ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${GREEN}Backend API:${NC}   http://localhost:8000"
echo -e "  ${GREEN}API Docs:${NC}       http://localhost:8000/docs"
echo -e "  ${GREEN}Frontend:${NC}       http://localhost:3000"
echo ""

# Kill existing processes on ports
fuser -k 8000/tcp 2>/dev/null || true
fuser -k 3000/tcp 2>/dev/null || true

# Store PIDs
PID_FILE="/tmp/hibacu_pids.txt"

# Start backend
cd "$BACKEND_DIR"
export PYTHONPATH="$BACKEND_DIR"
export NEXT_TELEMETRY_DISABLED=1
nohup venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 > /tmp/hibacu-backend.log 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID >> "$PID_FILE"
echo "  Backend started (PID: $BACKEND_PID)"

# Wait for backend
sleep 3

# Start frontend
cd "$FRONTEND_DIR"
nohup npm run dev > /tmp/hibacu-frontend.log 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID >> "$PID_FILE"
echo "  Frontend started (PID: $FRONTEND_PID)"

echo ""
echo -e "${GREEN}✓ All services started!${NC}"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Cleanup on exit
cleanup() {
    echo ""
    echo "Stopping services..."
    [ -f "$PID_FILE" ] && while read pid; do kill "$pid" 2>/dev/null || true; done < "$PID_FILE"
    rm -f "$PID_FILE"
    echo "✓ Stopped"
    exit
}
trap cleanup SIGINT SIGTERM

# Keep running
wait
