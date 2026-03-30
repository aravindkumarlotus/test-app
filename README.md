# Hibacu — Church Community Management SaaS

A production-ready, multi-tenant church community management platform.

## Tech Stack

- **Backend**: FastAPI + SQLAlchemy + PostgreSQL + Redis
- **Frontend**: Next.js 14 + TypeScript + Tailwind CSS
- **Auth**: JWT (access + refresh tokens) + bcrypt
- **Deployment**: Gunicorn/Uvicorn + Nginx + Systemd

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 18+
- PostgreSQL 15
- Redis 7

### Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Edit with your database credentials
python -m app.scripts.seed   # Seed demo data
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev   # Starts on http://localhost:3000
```

### Demo Login

- **Admin**: admin@hibacu.com / Admin123!
- **Priest**: priest@hibacu.com / Priest123!
- **Member**: mary@hibacu.com / Member123!

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── core/         # Config, security, permissions, Redis
│   │   ├── models/       # SQLAlchemy ORM models
│   │   ├── schemas/      # Pydantic request/response schemas
│   │   ├── routes/       # API route handlers
│   │   ├── services/     # Business logic layer
│   │   ├── scripts/      # Seed, utilities
│   │   ├── database.py   # SQLAlchemy engine/session
│   │   ├── dependencies.py
│   │   └── main.py       # FastAPI app entry point
│   ├── alembic/          # Database migrations
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── app/          # Next.js App Router pages
│       ├── components/   # Shared UI components
│       ├── lib/          # API client, utilities
│       ├── providers/    # React context providers
│       └── types/        # TypeScript interfaces
├── nginx/                # Nginx reverse proxy config
├── systemd/              # Systemd service files
└── deploy.sh             # Deployment script
```

## Features

- 🏛️ Multi-tenant church management
- 👥 Member profiles & families
- 📅 Events with registration
- 📢 Announcements (pinning support)
- 💬 1-to-1 messaging
- 📝 Community feed (likes & comments)
- 🙏 Prayer wall
- 👔 Committees
- 🔔 In-app notifications
- 🎵 Songs & quizzes
- 📖 Malayalam Bible with search
- 🔐 JWT auth with RBAC (5 roles)
- 📊 Admin dashboard with reports

## Malayalam Bible Module

The Bible module provides a complete Malayalam Bible reading experience with full-text search.

### Data Format
- **Format**: PostgreSQL with optimized indexes
- **Language**: Malayalam (Unicode UTF-8)
- **Source**: [Bible-Database by godlytalias](https://github.com/godlytalias/Bible-Database)

### Setup

1. Run the database migration:
```bash
cd backend
alembic upgrade head
```

2. Ingest the Bible data:
```bash
cd backend
python -m app.scripts.ingest_bible
```

### API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/bible/books` | List all Bible books (Old/New Testament) |
| `GET /api/bible/{book}/{chapter}` | Get all verses in a chapter |
| `GET /api/bible/{book}/{chapter}/{verse}` | Get a specific verse |
| `GET /api/bible/search?q=keyword` | Search verses by keyword |
| `GET /api/bible/random-verse` | Get a random verse |

### Frontend Pages

- `/bible` - Bible home with book list and daily verse
- `/bible/{book}/{chapter}` - Chapter view with verses
- `/bible/search` - Search interface with keyword highlighting

## API Documentation

Visit `http://localhost:8000/docs` for interactive Swagger API docs.
