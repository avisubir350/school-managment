#!/bin/sh
set -e

echo "🐳 Starting School Management System..."

# Wait for database to be ready
echo "⏳ Waiting for database connection..."
while ! nc -z mysql 3306; do
  echo "Waiting for MySQL to be ready..."
  sleep 2
done

echo "✅ Database is ready!"

# Start the application
echo "🚀 Starting the application..."
exec "$@"
