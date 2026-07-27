#!/bin/bash

# SEO Audit Tool Docker Startup Script

set -e

echo "🚀 SEO Audit Tool - Starting Docker services..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "📝 Please edit .env with your configuration, then run this script again."
    exit 1
fi

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${YELLOW}📦 Building Docker image...${NC}"
docker build -t seo-audit-tool:latest .

echo -e "${YELLOW}🐳 Starting services with docker-compose...${NC}"
docker-compose up -d

echo -e "${YELLOW}⏳ Waiting for services to be ready...${NC}"
sleep 5

# Check health
echo -e "${YELLOW}🏥 Checking service health...${NC}"

# API health check
if curl -sf http://localhost:3000/health > /dev/null; then
    echo -e "${GREEN}✓ API is healthy${NC}"
else
    echo -e "${RED}✗ API is not responding${NC}"
    exit 1
fi

# Database health check
if docker-compose exec -T postgres pg_isready -U seo_user > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Database is ready${NC}"
else
    echo -e "${RED}✗ Database is not ready${NC}"
    exit 1
fi

# Redis health check
if docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Redis is ready${NC}"
else
    echo -e "${RED}✗ Redis is not ready${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}✨ All services started successfully!${NC}"
echo ""
echo -e "${YELLOW}📱 Access points:${NC}"
echo "  Frontend:  http://localhost:80"
echo "  API:       http://localhost:3000/api"
echo "  Health:    http://localhost:3000/health"
echo ""
echo -e "${YELLOW}🔧 Useful commands:${NC}"
echo "  View logs:       docker-compose logs -f api"
echo "  Stop services:   docker-compose down"
echo "  DB shell:        docker-compose exec postgres psql -U seo_user -d seo_audit"
echo ""
echo -e "${GREEN}Ready to go! 🚀${NC}"
