# Docker Setup Guide

## 🚀 Quick Start

### Prerequisites
- Docker 20.10+
- Docker Compose 2.0+
- 4GB RAM minimum
- 2GB disk space

### 1. Clone & Setup

```bash
cd seo-tools
cp .env.example .env
```

### 2. Build & Run

```bash
# Build Docker image
docker build -t seo-audit-tool:latest .

# Start all services
docker-compose up -d

# Check status
docker-compose ps
```

### 3. Access Application

- **Frontend Dashboard**: http://localhost:80
- **API Backend**: http://localhost:3000/api
- **Health Check**: http://localhost:3000/health
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379

## 📋 Services

### Database (PostgreSQL)
```bash
# Connect to database
docker-compose exec postgres psql -U seo_user -d seo_audit

# View logs
docker-compose logs postgres
```

### Redis Cache
```bash
# Access Redis CLI
docker-compose exec redis redis-cli

# Check keys
docker-compose exec redis redis-cli KEYS '*'
```

### API Backend
```bash
# View API logs
docker-compose logs -f api

# Restart API
docker-compose restart api
```

### Nginx Web Server
```bash
# View Nginx logs
docker-compose logs nginx

# Reload Nginx config
docker-compose exec nginx nginx -s reload
```

## 🔧 Configuration

### Environment Variables

Edit `.env` file:

```env
# Node Environment
NODE_ENV=production

# Database
DB_USER=seo_user
DB_PASSWORD=seo_password
DB_NAME=seo_audit

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# Ports
API_PORT=3000
WEB_PORT=80
```

### Database Initialization

```bash
# Run migrations manually
docker-compose exec api npm run migrate

# Restore from backup
docker exec seo-tools-postgres pg_restore -U seo_user -d seo_audit < backup.sql
```

## 📊 Database Management

### Backup Database

```bash
docker-compose exec postgres pg_dump -U seo_user -d seo_audit > backup.sql
```

### Restore Database

```bash
docker-compose exec postgres psql -U seo_user -d seo_audit < backup.sql
```

### Clean Database

```bash
docker-compose exec postgres psql -U seo_user -d seo_audit -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
```

## 🐛 Debugging

### Check Container Logs

```bash
# All containers
docker-compose logs

# Specific service
docker-compose logs api

# Follow logs
docker-compose logs -f api

# Last 100 lines
docker-compose logs --tail=100 api
```

### Shell Access

```bash
# Access API container
docker-compose exec api sh

# Access Database
docker-compose exec postgres bash

# Access Nginx
docker-compose exec nginx sh
```

### Network Debugging

```bash
# Check network
docker network ls
docker inspect seo-tools_seo-network

# Test connectivity
docker-compose exec api ping redis
docker-compose exec api ping postgres
```

## 🔒 Security

### Production Deployment

1. **Update `.env` with strong passwords**

```env
DB_PASSWORD=your-very-secure-password-here
REDIS_PASSWORD=your-redis-password
JWT_SECRET=your-jwt-secret
```

2. **Enable HTTPS in Nginx**

Edit `nginx/conf.d/default.conf`:

```nginx
server {
    listen 443 ssl http2;
    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;
    # ... rest of config
}
```

3. **Use Docker Secrets** (for Swarm)

```bash
echo "seo_password" | docker secret create db_password -
```

4. **Set Resource Limits**

Edit `docker-compose.yml`:

```yaml
services:
  api:
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 512M
```

## 📈 Performance Tuning

### PostgreSQL

```bash
# Access postgres container
docker-compose exec postgres psql -U seo_user -d seo_audit

# Analyze tables
ANALYZE;

# Vacuum
VACUUM FULL;
```

### Redis

```bash
# Check memory usage
docker-compose exec redis redis-cli INFO memory

# Monitor commands
docker-compose exec redis redis-cli MONITOR
```

## 🔄 Updates & Maintenance

### Update Image

```bash
# Rebuild image
docker build -t seo-audit-tool:latest .

# Recreate containers
docker-compose up -d --build

# Remove old images
docker image prune
```

### Database Migrations

```bash
# Run pending migrations
docker-compose exec api npm run migrate

# Rollback
docker-compose exec api npm run migrate:rollback
```

### Clean Up

```bash
# Stop all services
docker-compose down

# Remove volumes (WARNING: deletes data)
docker-compose down -v

# Remove all unused images/volumes/networks
docker system prune -a
```

## 📱 Multi-Container Management

### View Resource Usage

```bash
docker stats

# Per container
docker stats seo-tools-api
```

### Scale Services

```bash
# Scale API instances (with load balancer)
docker-compose up -d --scale api=3
```

## 🚨 Troubleshooting

### Container Won't Start

```bash
# Check logs
docker-compose logs api

# Rebuild image
docker-compose build --no-cache api

# Restart service
docker-compose restart api
```

### Database Connection Failed

```bash
# Check PostgreSQL is running
docker-compose ps postgres

# Test connection
docker-compose exec api nc -zv postgres 5432

# Check credentials in .env
cat .env | grep DB_
```

### API Not Responding

```bash
# Check health endpoint
curl http://localhost:3000/health

# View logs
docker-compose logs -f api

# Restart
docker-compose restart api
```

### High Memory Usage

```bash
# Check memory
docker stats

# Limit memory in docker-compose.yml
# Restart containers
docker-compose up -d
```

## 📚 Useful Commands

```bash
# List all containers
docker-compose ps

# View specific logs
docker-compose logs --tail=50 -f api

# Execute command
docker-compose exec api npm run build

# Remove all stopped containers
docker container prune

# Inspect service
docker-compose exec api node -e "console.log(process.env.NODE_ENV)"
```

## 🔗 Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Reference](https://docs.docker.com/compose/compose-file/)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

---

**Ready?** Run `docker-compose up -d` and access http://localhost! 🚀
