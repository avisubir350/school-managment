#!/bin/bash

echo "🐳 Building School Management System Docker Images..."

# Build the application image
docker build -t school-management:latest .

echo "✅ Docker image built successfully!"
echo "📋 Available images:"
docker images | grep school-management

echo ""
echo "🚀 To run the application:"
echo "   docker-compose up -d"
echo ""
echo "🔍 To view logs:"
echo "   docker-compose logs -f"
echo ""
echo "🛑 To stop the application:"
echo "   docker-compose down"
