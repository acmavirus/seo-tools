.PHONY: help build up down logs test clean

help:
	@echo "SEO Audit Tool - Docker Commands"
	@echo ""
	@echo "Development:"
	@echo "  make dev           - Start development mode"
	@echo "  make build         - Build Docker image"
	@echo "  make up            - Start all services"
	@echo "  make down          - Stop all services"
	@echo ""
	@echo "Testing:"
	@echo "  make test          - Run all tests"
	@echo "  make test-unit     - Run unit tests"
	@echo "  make test-watch    - Run tests in watch mode"
	@echo ""
	@echo "Database:"
	@echo "  make db-shell      - Connect to PostgreSQL"
	@echo "  make db-backup     - Backup database"
	@echo "  make db-restore    - Restore database"
	@echo ""
	@echo "Maintenance:"
	@echo "  make logs          - View container logs"
	@echo "  make ps            - Show running containers"
	@echo "  make clean         - Remove all containers and volumes"
	@echo "  make restart       - Restart all services"

# Development
dev:
	docker-compose up -d
	npm run dev

build:
	docker build -t seo-audit-tool:latest .

up:
	docker-compose up -d

down:
	docker-compose down

# Testing
test:
	npm test

test-unit:
	npm test -- --testPathPattern="spec.ts$$"

test-watch:
	npm test -- --watch

# Database
db-shell:
	docker-compose exec postgres psql -U seo_user -d seo_audit

db-backup:
	docker-compose exec postgres pg_dump -U seo_user -d seo_audit > backup-$$(date +%Y%m%d-%H%M%S).sql
	@echo "Database backed up"

db-restore:
	@read -p "Enter backup file path: " backup; \
	docker-compose exec -T postgres psql -U seo_user -d seo_audit < $$backup

# Logs
logs:
	docker-compose logs -f api

logs-all:
	docker-compose logs -f

logs-db:
	docker-compose logs -f postgres

# Status
ps:
	docker-compose ps

stats:
	docker stats

# Maintenance
clean:
	docker-compose down -v
	docker system prune -af
	rm -rf dist node_modules

restart:
	docker-compose restart

rebuild:
	docker-compose up -d --build

# Setup
setup: .env
	docker build -t seo-audit-tool:latest .
	docker-compose up -d
	@echo "Setup complete! Access http://localhost"

.env:
	@echo "Creating .env from .env.example..."
	cp .env.example .env
	@echo "⚠️  Please edit .env with your configuration"

# Shortcuts
start: up
stop: down
update: rebuild
fresh: clean setup
