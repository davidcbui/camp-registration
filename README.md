# ⛺ Camp Registration App

A full-stack camp registration system with a Next.js frontend and FastAPI backend, fully containerized with Docker.

## Features

- **Multi-step registration form** with summary review before submission
- **Smart pricing**: $90/adult, $45/child (5-17), free under 5, 4th child free
- **Accommodation options**: Cabin or Hotel Room
- **Payment methods**: Check or Zelle
- **Admin CRUD dashboard** for managing all registrations
- **Revenue tracking** with stats overview

## Quick Start (Docker)

```bash
docker compose up --build
```

- **Frontend**: http://localhost:3002
- **Backend API**: http://localhost:8002
- **API Docs**: http://localhost:8002/docs

## Development (Without Docker)

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8002 --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Pricing Rules

| Category | Price |
|----------|-------|
| Adult (18+) | $90 |
| Child (5-17) | $45 |
| Under 5 | Free |
| 4th child in family | Free |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/registrations` | Create registration |
| GET | `/api/registrations` | List all registrations |
| GET | `/api/registrations/{id}` | Get single registration |
| PUT | `/api/registrations/{id}` | Update registration |
| DELETE | `/api/registrations/{id}` | Delete registration |
| POST | `/api/calculate-price` | Calculate pricing |
