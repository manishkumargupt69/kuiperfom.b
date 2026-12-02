# FOM Backend Single Environment Deployment Runbook

This guide details how to deploy **`fom-b`** as a single environment service on the server alongside existing applications (such as `relocation-b`) without port, database, or Redis collisions.

---

## 1. Directory Structure

Deploy `fom-b` under a single application folder:

```text
/home/ashish/fom/backend
```

---

## 2. Dedicated PostgreSQL Database

Create a single PostgreSQL database for FOM:

```sql
CREATE DATABASE fom_db;
```

Set the `DATABASE_URL` in `.env`:
```env
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/fom_db"
PORT=5015
GCS_BUCKET_NAME=fom-b
```

---

## 3. PM2 Process Configuration (`ecosystem.config.js`)

| App Name | Server Directory | Port | Redis URL |
| :--- | :--- | :--- | :--- |
| `fom-backend` | `/home/ashish/fom/backend` | `5015` | `redis://127.0.0.1:6379/3` |

---

## 4. Deployment Steps

```bash
# 1. Clone/pull project code
cd /home/ashish/fom/backend

# 2. Install dependencies & generate schema
npm install
npm run prisma:generate

# 3. Create/Sync database schema
npx prisma db push

# 4. Start single environment PM2 process
pm2 start ecosystem.config.js
pm2 save
```
