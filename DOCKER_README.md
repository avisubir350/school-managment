# 🐳 School Management System - Docker Setup

## 📋 Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- At least 2GB RAM available
- Ports 3000 and 3306 available

## 🚀 Quick Start

### Option 1: Using Scripts (Recommended)
```bash
# Build the Docker image
./docker-build.sh

# Run the complete stack
./docker-run.sh
```

### Option 2: Manual Commands
```bash
# Build and start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## 🏗️ Architecture

The Docker setup includes:

- **App Container**: Node.js application (school-management:latest)
- **MySQL Container**: Database server (mysql:8.0)
- **DB Init Container**: One-time database initialization
- **Persistent Volume**: MySQL data storage
- **Network**: Isolated bridge network

## 📊 Services

| Service | Container | Port | Description |
|---------|-----------|------|-------------|
| app | school_app | 3000 | Main application |
| mysql | school_mysql | 3306 | Database server |
| db-init | school_db_init | - | Database initialization |

## 🌐 Access Points

- **Web Application**: http://localhost:3000
- **MySQL Database**: localhost:3306
- **Health Check**: http://localhost:3000 (app status)

## 🔑 Default Credentials

### Application Login
- **Admin**: `admin` / `admin123`
- **Teacher**: `teacher` / `teacher123`
- **Student**: `student` / `student123`

### Database Access
- **Root User**: `root` / `school123`
- **App User**: `school_user` / `school_pass`
- **Database**: `school_management`

## 📋 Docker Commands

### Basic Operations
```bash
# Start services
docker-compose up -d

# Stop services
docker-compose down

# Restart services
docker-compose restart

# View logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f app
docker-compose logs -f mysql
```

### Database Operations
```bash
# Access MySQL shell
docker-compose exec mysql mysql -u root -pschool123 school_management

# Backup database
docker-compose exec mysql mysqldump -u root -pschool123 school_management > backup.sql

# Restore database
docker-compose exec -T mysql mysql -u root -pschool123 school_management < backup.sql
```

### Application Operations
```bash
# Access app container shell
docker-compose exec app sh

# View app files
docker-compose exec app ls -la

# Check app health
docker-compose exec app curl http://localhost:3000
```

## 🔧 Configuration

### Environment Variables
The application uses these environment variables:

```env
NODE_ENV=production
PORT=3000
DB_HOST=mysql
DB_USER=root
DB_PASSWORD=school123
DB_NAME=school_management
DB_PORT=3306
JWT_SECRET=super_secret_jwt_key_for_school_management_system_2024
JWT_EXPIRES_IN=7d
```

### Volumes
- `mysql_data`: Persistent MySQL data storage
- `./uploads`: File uploads (mounted to host)

### Networks
- `school_network`: Isolated bridge network for service communication

## 🔍 Troubleshooting

### Common Issues

1. **Port Already in Use**
   ```bash
   # Check what's using the port
   netstat -tlnp | grep :3000
   
   # Stop conflicting services
   sudo systemctl stop mysql  # if MySQL is running locally
   ```

2. **Database Connection Failed**
   ```bash
   # Check MySQL container status
   docker-compose ps mysql
   
   # View MySQL logs
   docker-compose logs mysql
   
   # Restart MySQL
   docker-compose restart mysql
   ```

3. **App Won't Start**
   ```bash
   # Check app logs
   docker-compose logs app
   
   # Rebuild app container
   docker-compose build app
   docker-compose up -d app
   ```

### Health Checks
```bash
# Check all service health
docker-compose ps

# Test app endpoint
curl http://localhost:3000

# Test database connection
docker-compose exec mysql mysqladmin ping -h localhost
```

## 🔄 Updates and Maintenance

### Update Application
```bash
# Rebuild with latest changes
docker-compose build app
docker-compose up -d app
```

### Database Maintenance
```bash
# Create database backup
docker-compose exec mysql mysqldump -u root -pschool123 school_management > backup_$(date +%Y%m%d).sql

# Clean up old containers
docker system prune -f
```

### Reset Everything
```bash
# Stop and remove all containers and volumes
docker-compose down -v

# Remove images
docker rmi school-management:latest

# Start fresh
./docker-build.sh
./docker-run.sh
```

## 📈 Production Considerations

For production deployment:

1. **Security**:
   - Change default passwords
   - Use secrets management
   - Enable SSL/TLS
   - Configure firewall rules

2. **Performance**:
   - Increase MySQL memory limits
   - Configure connection pooling
   - Set up load balancing

3. **Monitoring**:
   - Add logging aggregation
   - Set up health monitoring
   - Configure alerts

4. **Backup**:
   - Automated database backups
   - File system snapshots
   - Disaster recovery plan

## 🆘 Support

If you encounter issues:

1. Check the logs: `docker-compose logs -f`
2. Verify service status: `docker-compose ps`
3. Test connectivity: `curl http://localhost:3000`
4. Review this documentation
5. Check Docker and Docker Compose versions

---

**🎉 Your School Management System is now containerized and ready for deployment!**
