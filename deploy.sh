#!/bin/bash
# Hibacu — Deployment script for AWS EC2 (Ubuntu)
set -e

PROJECT_DIR="/home/ubuntu/Hibacu"
BACKEND_DIR="${PROJECT_DIR}/backend"
FRONTEND_DIR="${PROJECT_DIR}/frontend"

echo "🚀 Deploying Hibacu..."

# 1. Pull latest code
cd "$PROJECT_DIR"
git pull origin main

# 2. Backend
echo "📦 Setting up backend..."
cd "$BACKEND_DIR"
python3 -m venv venv 2>/dev/null || true
source venv/bin/activate
pip install -r requirements.txt --quiet

# Copy env if it doesn't exist
if [ ! -f .env ]; then
    cp .env.example .env
    echo "⚠️  Created .env from .env.example — please configure it!"
fi

# Run seed
python -m app.scripts.seed

# 3. Frontend
echo "📦 Setting up frontend..."
cd "$FRONTEND_DIR"
npm ci --production=false
npm run build

# 4. Services
echo "🔄 Restarting services..."
sudo systemctl daemon-reload
sudo systemctl restart hibacu-backend
sudo systemctl restart hibacu-frontend
sudo systemctl restart nginx

echo "✅ Deployment complete!"
echo "   Backend:  http://localhost:8000"
echo "   Frontend: http://localhost:3000"
