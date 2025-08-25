#!/bin/bash

echo "🚀 Starting School Management System with Docker Compose..."

# Stop any existing containers
docker-compose down

# Start the services
docker-compose up -d

echo "⏳ Waiting for services to start..."
sleep 10

# Check service status
echo "📊 Service Status:"
docker-compose ps

echo ""
echo "🌐 Application URLs:"
echo "   Web Interface: http://localhost:3000"
echo "   MySQL Database: localhost:3306"
echo ""
echo "🔑 Login Credentials:"
echo "   Admin: admin / admin123"
echo "   Teacher: teacher / teacher123"
echo "   Student: student / student123"
echo ""
echo "📋 Useful Commands:"
echo "   View logs: docker-compose logs -f"
echo "   Stop services: docker-compose down"
echo "   Restart services: docker-compose restart"
echo "   View database: docker-compose exec mysql mysql -u root -pschool123 school_management"
