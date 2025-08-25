# 🏫 School Management System

A comprehensive web-based school management system built with Node.js, Express, MySQL, and Bootstrap. This system provides functionality for managing students, teachers, classes, subjects, grades, and attendance.

![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)
![MySQL](https://img.shields.io/badge/MySQL-8.0+-blue.svg)
![Docker](https://img.shields.io/badge/Docker-Ready-blue.svg)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

## 🚀 Quick Start with Docker

```bash
# Clone the repository
git clone <your-repo-url>
cd school-management

# Start with Docker (Recommended)
docker-compose up -d

# Access the application
open http://localhost:3000
```

## 🔑 Default Login Credentials

- **Admin**: `admin` / `admin123`
- **Teacher**: `teacher` / `teacher123`
- **Student**: `student` / `student123`

## Features

### 🔐 Authentication & Authorization
- JWT-based authentication
- Role-based access control (Admin, Teacher, Student)
- Secure password hashing with bcrypt

### 👨‍🎓 Student Management
- Student registration and profile management
- Class assignment and enrollment tracking
- Parent/guardian information management
- Student status tracking (active, inactive, graduated)

### 👩‍🏫 Teacher Management
- Teacher profile and qualification management
- Subject and class assignments
- Experience and salary tracking
- Teacher performance monitoring

### 🏫 Class Management
- Class creation and management
- Student capacity management
- Class teacher assignments
- Academic year tracking

### 📚 Subject Management
- Subject creation and categorization
- Grade level assignments
- Credit system management
- Subject-teacher assignments

### 📊 Grade Management
- Multiple exam types (quiz, midterm, final, assignment, project)
- Automatic grade calculation and letter grades
- Grade statistics and analytics
- Report card generation

### 📅 Attendance Management
- Daily attendance tracking
- Multiple attendance statuses (present, absent, late, excused)
- Attendance statistics and reports
- Bulk attendance marking

### 📈 Dashboard & Analytics
- Real-time statistics and metrics
- Recent activities tracking
- Attendance summaries
- Performance analytics

## Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MySQL** - Database
- **JWT** - Authentication
- **bcryptjs** - Password hashing
- **express-validator** - Input validation
- **helmet** - Security middleware
- **cors** - Cross-origin resource sharing

### Frontend
- **HTML5** - Markup
- **Bootstrap 5** - CSS framework
- **JavaScript (ES6+)** - Client-side logic
- **Font Awesome** - Icons

## Installation

### Prerequisites
- Node.js (v14 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd school-management
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit the `.env` file with your configuration:
   ```env
   # Server Configuration
   PORT=3000
   NODE_ENV=development

   # Database Configuration
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=school_management
   DB_PORT=3306

   # JWT Configuration
   JWT_SECRET=your_super_secret_jwt_key_here
   JWT_EXPIRES_IN=7d
   ```

4. **Initialize the database**
   ```bash
   node init-db.js
   ```

5. **Start the server**
   ```bash
   npm start
   ```
   
   For development with auto-restart:
   ```bash
   npm run dev
   ```

6. **Access the application**
   Open your browser and navigate to `http://localhost:3000`

## Default Login Credentials

After running the database initialization script, you can use these credentials:

- **Admin**: `admin` / `admin123`
- **Teacher**: `teacher` / `teacher123`
- **Student**: `student` / `student123`

## API Documentation

### Authentication Endpoints
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/change-password` - Change password

### Student Endpoints
- `GET /api/students` - Get all students
- `GET /api/students/:id` - Get student by ID
- `POST /api/students` - Create new student
- `PUT /api/students/:id` - Update student
- `DELETE /api/students/:id` - Delete student
- `GET /api/students/:id/grades` - Get student grades
- `GET /api/students/:id/attendance` - Get student attendance

### Teacher Endpoints
- `GET /api/teachers` - Get all teachers
- `GET /api/teachers/:id` - Get teacher by ID
- `POST /api/teachers` - Create new teacher
- `PUT /api/teachers/:id` - Update teacher
- `DELETE /api/teachers/:id` - Delete teacher
- `GET /api/teachers/:id/classes` - Get teacher's classes
- `GET /api/teachers/:id/subjects` - Get teacher's subjects

### Class Endpoints
- `GET /api/classes` - Get all classes
- `GET /api/classes/:id` - Get class by ID
- `POST /api/classes` - Create new class
- `PUT /api/classes/:id` - Update class
- `DELETE /api/classes/:id` - Delete class
- `GET /api/classes/:id/students` - Get class students
- `POST /api/classes/:id/subjects` - Add subject to class

### Subject Endpoints
- `GET /api/subjects` - Get all subjects
- `GET /api/subjects/:id` - Get subject by ID
- `POST /api/subjects` - Create new subject
- `PUT /api/subjects/:id` - Update subject
- `DELETE /api/subjects/:id` - Delete subject
- `GET /api/subjects/grade/:grade_level` - Get subjects by grade

### Grade Endpoints
- `GET /api/grades` - Get all grades
- `GET /api/grades/:id` - Get grade by ID
- `POST /api/grades` - Create new grade
- `PUT /api/grades/:id` - Update grade
- `DELETE /api/grades/:id` - Delete grade
- `GET /api/grades/report-card/student/:id` - Get student report card

### Attendance Endpoints
- `GET /api/attendance` - Get attendance records
- `GET /api/attendance/:id` - Get attendance by ID
- `POST /api/attendance` - Mark attendance
- `POST /api/attendance/bulk` - Bulk mark attendance
- `PUT /api/attendance/:id` - Update attendance
- `DELETE /api/attendance/:id` - Delete attendance record

## Database Schema

The system uses the following main tables:

- **users** - Authentication and user management
- **students** - Student information and profiles
- **teachers** - Teacher information and profiles
- **classes** - Class information and management
- **subjects** - Subject definitions and metadata
- **class_subjects** - Many-to-many relationship between classes and subjects
- **grades** - Student grades and exam results
- **attendance** - Daily attendance records

## Security Features

- JWT token-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- SQL injection prevention
- Rate limiting
- CORS protection
- Security headers with Helmet

## Development

### Project Structure
```
school-management/
├── config/
│   └── database.js          # Database configuration
├── middleware/
│   └── auth.js              # Authentication middleware
├── routes/
│   ├── auth.js              # Authentication routes
│   ├── students.js          # Student routes
│   ├── teachers.js          # Teacher routes
│   ├── classes.js           # Class routes
│   ├── subjects.js          # Subject routes
│   ├── grades.js            # Grade routes
│   └── attendance.js        # Attendance routes
├── public/
│   ├── index.html           # Main HTML file
│   └── app.js               # Frontend JavaScript
├── server.js                # Main server file
├── init-db.js               # Database initialization
├── package.json             # Dependencies and scripts
└── README.md                # This file
```

### Adding New Features

1. **Backend**: Add new routes in the `routes/` directory
2. **Frontend**: Update `public/app.js` and `public/index.html`
3. **Database**: Modify `config/database.js` for schema changes

### Running Tests

```bash
npm test
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -am 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Create a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions, please open an issue in the GitHub repository or contact the development team.

## Roadmap

### Upcoming Features
- [ ] Email notifications
- [ ] SMS integration
- [ ] Advanced reporting
- [ ] Mobile app
- [ ] Parent portal
- [ ] Online exam system
- [ ] Library management
- [ ] Fee management
- [ ] Timetable management
- [ ] Transport management

### Version History
- **v1.0.0** - Initial release with core functionality
  - User authentication and authorization
  - Student, teacher, class, and subject management
  - Grade and attendance tracking
  - Basic dashboard and reporting
