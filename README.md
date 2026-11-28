# Logistiq Innovation

Trucking / fleet management portal for **https://portal.logistiqinnovations.ca** (formerly "Black River").
This repo holds all three apps:

| Folder | What it is | README |
|---|---|---|
| `backend/` | Express + MongoDB + Socket.IO API | [backend/README.md](backend/README.md) |
| `frontend/` | React 19 + Vite web portal (admin, dispatch, HR, accounts, etc.) | [frontend/README.md](frontend/README.md) |
| `mobile-app/` | Expo / React Native driver app | `mobile-app/.env.example` |

## Quick start (local)

```bash
git clone https://github.com/logistiqinnovation-hub/logistiqinnovation.git
cd logistiqinnovation

# 1. backend (needs MongoDB + a .env, see backend/README.md)
cd backend && npm ci && npm start

# 2. frontend, in a second terminal
cd frontend && npm ci && npm run dev     # http://localhost:5173
```

## Deploying

The live server serves the web portal from **`backend/dist.zip`**. A frontend change is not live until that zip is rebuilt, committed and unzipped on the server.

- Build the zip: [frontend/README.md → "Building for production"](frontend/README.md#6-building-for-production-distzip)
- Put it on the server: [backend/README.md → "Deploy"](backend/README.md#8-deploy-production-aws-ec2)
