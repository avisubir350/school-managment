#!/bin/bash

echo "🏫 School Management System Setup"
echo "================================="

# Check if MySQL is running
if ! command -v mysql &> /dev/null; then
    echo "❌ MySQL is not installed. Please install MySQL first."
    exit 1
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Check if .env file exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Please configure your database settings in .env file"
    echo "📝 Example configuration:"
    echo "DB_HOST=localhost"
    echo "DB_USER=root"
    echo "DB_PASSWORD=your_password"
    echo "DB_NAME=school_management"
    echo ""
    echo "You can copy from .env.example and modify as needed"
    exit 1
fi

echo "🔧 Initializing database..."
node init-db.js

if [ $? -eq 0 ]; then
    echo ""
    echo "🚀 Starting the School Management System..."
    echo "📱 Access the application at: http://localhost:3000"
    echo ""
    npm start
else
    echo "❌ Database initialization failed. Please check your MySQL connection and .env configuration."
    exit 1
fi
