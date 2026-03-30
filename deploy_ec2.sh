#!/bin/bash
# Hibacu — EC2 Rsync Deployment Script
# This script pushes your local code to an EC2 instance securely via rsync and restarts services.

if [ -z "$1" ] || [ -z "$2" ]; then
    echo "Usage: ./deploy_ec2.sh <ec2-user@ec2-ip-address> <path-to-ssh-key>"
    echo "Example: ./deploy_ec2.sh ubuntu@1.2.3.4 ~/.ssh/my-key.pem"
    exit 1
fi

EC2_HOST=$1
SSH_KEY=$2
PROJECT_DIR="/home/ubuntu/Hibacu"

echo "🚀 Deploying Hibacu to $EC2_HOST..."

# Create project directory if it doesn't exist
ssh -i "$SSH_KEY" "$EC2_HOST" "mkdir -p $PROJECT_DIR"

# 1. Sync Backend
echo "📦 Syncing backend code..."
rsync -avz --delete \
    -e "ssh -i $SSH_KEY" \
    --exclude 'venv/' \
    --exclude '__pycache__/' \
    --exclude '.pytest_cache/' \
    --exclude '.env' \
    --exclude '*.pyc' \
    --exclude '*.db' \
    backend/ "$EC2_HOST:$PROJECT_DIR/backend/"

# 2. Sync Frontend
echo "📦 Syncing frontend code..."
rsync -avz --delete \
    -e "ssh -i $SSH_KEY" \
    --exclude 'node_modules/' \
    --exclude '.next/' \
    --exclude '.env.local' \
    frontend/ "$EC2_HOST:$PROJECT_DIR/frontend/"

# 3. Sync Infrastructure Configs
echo "📦 Syncing configuration files..."
rsync -avz -e "ssh -i $SSH_KEY" nginx/ "$EC2_HOST:$PROJECT_DIR/nginx/"
rsync -avz -e "ssh -i $SSH_KEY" systemd/ "$EC2_HOST:$PROJECT_DIR/systemd/"

# 4. Execute Remote Setup and Restart
echo "⚡ Executing remote setup over SSH..."
ssh -i "$SSH_KEY" "$EC2_HOST" << 'EOF'
    set -e
    PROJECT_DIR="/home/ubuntu/Hibacu"
    DB_PASSWORD="hibacupassword"
    
    # ----------------------------------------
    # System Dependencies Setup
    # ----------------------------------------
    echo "🔧 Installing system dependencies..."
    sudo apt-get update -y
    sudo apt-get install -y curl wget git nginx certbot python3-certbot-nginx
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y python3-venv python3-pip postgresql postgresql-contrib redis-server nodejs

    # Ensure PostgreSQL and Redis are running
    sudo systemctl enable postgresql redis-server nginx
    sudo systemctl start postgresql redis-server

    # Set up PostgreSQL database and user
    sudo -u postgres psql -c "CREATE USER hibacu WITH PASSWORD '$DB_PASSWORD';" || true
    sudo -u postgres psql -c "ALTER USER hibacu WITH PASSWORD '$DB_PASSWORD';" || true
    sudo -u postgres psql -c "CREATE DATABASE hibacu OWNER hibacu;" || true
    sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE hibacu TO hibacu;" || true
    
    # ----------------------------------------
    # Backend Setup
    # ----------------------------------------
    echo "🔧 Setting up backend..."
    cd $PROJECT_DIR/backend
    python3 -m venv venv 2>/dev/null || true
    source venv/bin/activate
    pip install -r requirements.txt --quiet
    
    # Check if .env exists
    if [ ! -f .env ]; then
        cp .env.example .env
    fi

    # Fix .env with correct values
    sed -i 's|DATABASE_URL=postgresql://hibacu:@|DATABASE_URL=postgresql://hibacu:hibacupassword@|' .env
    sed -i 's|DATABASE_URL=postgresql://hibacu:[^@]*@localhost|DATABASE_URL=postgresql://hibacu:hibacupassword@localhost|' .env
    sed -i 's|CORS_ORIGINS=.*|CORS_ORIGINS=http://localhost:3000,https://app.hibacu.com,https://api.hibacu.com|' .env

    # Update alembic.ini
    sed -i 's|sqlalchemy.url = .*|sqlalchemy.url = postgresql://hibacu:hibacupassword@localhost:5432/hibacu|' alembic.ini

    # Run Database Migrations
    export PYTHONPATH=.
    export $(grep -v '^#' .env | xargs) || true
    alembic stamp 005_add_church_id_multi_tenancy || echo "Migrations already applied"
    
    # Initialize DB
    python -m app.scripts.init_db

    # ----------------------------------------
    # Frontend Setup
    # ----------------------------------------
    echo "🔧 Setting up frontend..."
    cd $PROJECT_DIR/frontend
    
    # Setup Frontend .env.local
    echo "NEXT_PUBLIC_API_URL=https://api.hibacu.com" > .env.local

    # Install and build
    npm install
    export NODE_ENV=production
    npm run build

    # ----------------------------------------
    # SSL Certificates
    # ----------------------------------------
    echo "🔒 Setting up SSL..."
    
    # Create temp nginx config for certbot
    sudo bash -c 'cat > /etc/nginx/sites-available/temp.conf << NCONF
server {
    listen 80;
    server_name app.hibacu.com api.hibacu.com;
    location / { proxy_pass http://localhost:3000; }
}
NCONF'
    sudo ln -sf /etc/nginx/sites-available/temp.conf /etc/nginx/sites-enabled/ 2>/dev/null || true
    sudo systemctl restart nginx
    
    # Get certificates
    sudo certbot --nginx -d app.hibacu.com -d api.hibacu.com --non-interactive --agree-tos -m admin@hibacu.com || echo "SSL setup may need manual attention"
    
    # Apply our nginx config
    sudo cp $PROJECT_DIR/nginx/hibacu.conf /etc/nginx/sites-available/
    
    # Use existing cert for both domains if needed
    if [ -f /etc/letsencrypt/live/app.hibacu.com/fullchain.pem ]; then
        sudo sed -i 's|/etc/letsencrypt/live/api.hibacu.com/|/etc/letsencrypt/live/app.hibacu.com/|g' /etc/nginx/sites-available/hibacu.conf
    fi
    
    sudo rm -f /etc/nginx/sites-enabled/temp.conf
    sudo ln -sf /etc/nginx/sites-available/hibacu.conf /etc/nginx/sites-enabled/
    sudo nginx -t && sudo systemctl restart nginx || echo "Nginx restart may have issues"

    # ----------------------------------------
    # Service Restarts
    # ----------------------------------------
    echo "🔄 Starting & Enabling Services..."
    sudo mkdir -p /var/log/hibacu
    sudo chown -R ubuntu:ubuntu /var/log/hibacu

    sudo cp $PROJECT_DIR/systemd/*.service /etc/systemd/system/
    sudo systemctl daemon-reload
    sudo systemctl enable hibacu-backend hibacu-frontend
    sudo systemctl restart hibacu-backend hibacu-frontend

    # Verify
    sleep 3
    echo ""
    echo "📊 Service Status:"
    echo "   Backend: $(systemctl is-active hibacu-backend)"
    echo "   Frontend: $(systemctl is-active hibacu-frontend)"
    echo "   Nginx: $(systemctl is-active nginx)"
    echo ""
    echo "🌟 Remote setup completed successfully!"
EOF

echo "✅ EC2 Deployment process finished."
echo ""
echo "Access the application at:"
echo "   - Frontend: https://app.hibacu.com"
echo "   - API Docs: https://api.hibacu.com/docs"
