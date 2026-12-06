# SiteGuard247 Zero-Code Docker Deployment

GitHub Actions builds `siteguard247-backend` (`kuiperfom.b`) and `siteguard247-frontend` (`kuiperfom.f`) and pushes images to `ghcr.io`.

## Server Deployment (No Source Code Needed)
```bash
sudo mkdir -p /opt/siteguard247/backups && sudo chown -R $USER:$USER /opt/siteguard247
cd /opt/siteguard247
curl -fsSL https://raw.githubusercontent.com/manishkumargupt69/kuiperfom.b/main/docker/docker-compose.yml -o docker-compose.yml
curl -fsSL https://raw.githubusercontent.com/manishkumargupt69/kuiperfom.b/main/docker/nginx.conf -o nginx.conf
curl -fsSL https://raw.githubusercontent.com/manishkumargupt69/kuiperfom.b/main/docker/.env.example -o .env
nano .env
docker compose pull && docker compose up -d
```

- Frontend: `http://<SERVER_IP>:<APP_PORT>/`
- Backend Swagger check: `http://<SERVER_IP>:<APP_PORT>/fom-api/swagger.json`
