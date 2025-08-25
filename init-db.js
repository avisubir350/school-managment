require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, initializeDatabase } = require('./config/database');

async function initializeSchoolDatabase() {
  try {
    console.log('Initializing school management database...');
    
    // Initialize database and create tables
    await initializeDatabase();
    
    // Create default admin user
    const adminPassword = await bcrypt.hash('admin123', 12);
    await pool.execute(`
      INSERT IGNORE INTO users (username, email, password, role) 
      VALUES ('admin', 'admin@school.com', ?, 'admin')
    `, [adminPassword]);
    
    // Create sample teacher user
    const teacherPassword = await bcrypt.hash('teacher123', 12);
    await pool.execute(`
      INSERT IGNORE INTO users (username, email, password, role) 
      VALUES ('teacher', 'teacher@school.com', ?, 'teacher')
    `, [teacherPassword]);
    
    // Create sample student user
    const studentPassword = await bcrypt.hash('student123', 12);
    await pool.execute(`
      INSERT IGNORE INTO users (username, email, password, role) 
      VALUES ('student', 'student@school.com', ?, 'student')
    `, [studentPassword]);
    
    // Insert sample teachers
    await pool.execute(`
      INSERT IGNORE INTO teachers (
        teacher_id, first_name, last_name, email, phone, 
        qualification, experience_years, salary
      ) VALUES 
      ('T001', 'John', 'Smith', 'john.smith@school.com', '1234567890', 'M.Sc Mathematics', 5, 50000.00),
      ('T002', 'Sarah', 'Johnson', 'sarah.johnson@school.com', '1234567891', 'M.A English', 8, 55000.00),
      ('T003', 'Michael', 'Brown', 'michael.brown@school.com', '1234567892', 'M.Sc Physics', 6, 52000.00),
      ('T004', 'Emily', 'Davis', 'emily.davis@school.com', '1234567893', 'M.A History', 4, 48000.00),
      ('T005', 'David', 'Wilson', 'david.wilson@school.com', '1234567894', 'M.Sc Chemistry', 7, 53000.00)
    `);
    
    // Insert sample classes
    await pool.execute(`
      INSERT IGNORE INTO classes (
        class_name, grade_level, section, class_teacher_id, academic_year
      ) VALUES 
      ('Grade 9', 9, 'A', 1, '2024-25'),
      ('Grade 9', 9, 'B', 2, '2024-25'),
      ('Grade 10', 10, 'A', 3, '2024-25'),
      ('Grade 10', 10, 'B', 4, '2024-25'),
      ('Grade 11', 11, 'A', 5, '2024-25'),
      ('Grade 12', 12, 'A', 1, '2024-25')
    `);
    
    // Insert sample subjects
    await pool.execute(`
      INSERT IGNORE INTO subjects (
        subject_name, subject_code, grade_level, credits
      ) VALUES 
      ('Mathematics', 'MATH9', 9, 4),
      ('English', 'ENG9', 9, 3),
      ('Science', 'SCI9', 9, 4),
      ('Social Studies', 'SS9', 9, 3),
      ('Mathematics', 'MATH10', 10, 4),
      ('English', 'ENG10', 10, 3),
      ('Physics', 'PHY10', 10, 4),
      ('Chemistry', 'CHEM10', 10, 4),
      ('Biology', 'BIO10', 10, 4),
      ('History', 'HIST10', 10, 3),
      ('Mathematics', 'MATH11', 11, 4),
      ('Physics', 'PHY11', 11, 4),
      ('Chemistry', 'CHEM11', 11, 4),
      ('Mathematics', 'MATH12', 12, 4),
      ('Physics', 'PHY12', 12, 4),
      ('Chemistry', 'CHEM12', 12, 4)
    `);
    
    // Insert sample students
    await pool.execute(`
      INSERT IGNORE INTO students (
        student_id, first_name, last_name, date_of_birth, gender,
        phone, parent_name, parent_phone, parent_email, class_id
      ) VALUES 
      ('S001', 'Alice', 'Johnson', '2008-05-15', 'female', '9876543210', 'Robert Johnson', '9876543211', 'robert.j@email.com', 1),
      ('S002', 'Bob', 'Smith', '2008-03-22', 'male', '9876543212', 'Mary Smith', '9876543213', 'mary.s@email.com', 1),
      ('S003', 'Carol', 'Brown', '2008-07-10', 'female', '9876543214', 'James Brown', '9876543215', 'james.b@email.com', 2),
      ('S004', 'David', 'Wilson', '2007-12-05', 'male', '9876543216', 'Linda Wilson', '9876543217', 'linda.w@email.com', 3),
      ('S005', 'Emma', 'Davis', '2007-09-18', 'female', '9876543218', 'Thomas Davis', '9876543219', 'thomas.d@email.com', 3),
      ('S006', 'Frank', 'Miller', '2007-04-25', 'male', '9876543220', 'Susan Miller', '9876543221', 'susan.m@email.com', 4),
      ('S007', 'Grace', 'Taylor', '2006-11-12', 'female', '9876543222', 'Paul Taylor', '9876543223', 'paul.t@email.com', 5),
      ('S008', 'Henry', 'Anderson', '2005-08-30', 'male', '9876543224', 'Nancy Anderson', '9876543225', 'nancy.a@email.com', 6)
    `);
    
    // Assign subjects to classes
    await pool.execute(`
      INSERT IGNORE INTO class_subjects (class_id, subject_id, teacher_id) VALUES 
      (1, 1, 1), (1, 2, 2), (1, 3, 3), (1, 4, 4),
      (2, 1, 1), (2, 2, 2), (2, 3, 3), (2, 4, 4),
      (3, 5, 1), (3, 6, 2), (3, 7, 3), (3, 8, 5), (3, 9, 3), (3, 10, 4),
      (4, 5, 1), (4, 6, 2), (4, 7, 3), (4, 8, 5), (4, 9, 3), (4, 10, 4),
      (5, 11, 1), (5, 12, 3), (5, 13, 5),
      (6, 14, 1), (6, 15, 3), (6, 16, 5)
    `);
    
    // Insert sample grades
    await pool.execute(`
      INSERT IGNORE INTO grades (
        student_id, subject_id, class_id, exam_type, marks_obtained, 
        total_marks, grade_letter, exam_date, academic_year, semester
      ) VALUES 
      (1, 1, 1, 'midterm', 85, 100, 'A', '2024-10-15', '2024-25', 'Fall'),
      (1, 2, 1, 'midterm', 78, 100, 'B+', '2024-10-16', '2024-25', 'Fall'),
      (1, 3, 1, 'midterm', 92, 100, 'A+', '2024-10-17', '2024-25', 'Fall'),
      (2, 1, 1, 'midterm', 76, 100, 'B+', '2024-10-15', '2024-25', 'Fall'),
      (2, 2, 1, 'midterm', 82, 100, 'A-', '2024-10-16', '2024-25', 'Fall'),
      (2, 3, 1, 'midterm', 88, 100, 'A', '2024-10-17', '2024-25', 'Fall'),
      (3, 1, 2, 'midterm', 90, 100, 'A+', '2024-10-15', '2024-25', 'Fall'),
      (3, 2, 2, 'midterm', 85, 100, 'A', '2024-10-16', '2024-25', 'Fall')
    `);
    
    // Insert sample attendance records
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const dayBefore = new Date(today);
    dayBefore.setDate(dayBefore.getDate() - 2);
    
    await pool.execute(`
      INSERT IGNORE INTO attendance (
        student_id, class_id, subject_id, attendance_date, status, marked_by
      ) VALUES 
      (1, 1, 1, ?, 'present', 1),
      (2, 1, 1, ?, 'present', 1),
      (3, 2, 1, ?, 'absent', 1),
      (1, 1, 2, ?, 'present', 2),
      (2, 1, 2, ?, 'late', 2),
      (3, 2, 2, ?, 'present', 2),
      (4, 3, 5, ?, 'present', 1),
      (5, 3, 5, ?, 'present', 1)
    `, [
      today.toISOString().split('T')[0],
      today.toISOString().split('T')[0],
      today.toISOString().split('T')[0],
      yesterday.toISOString().split('T')[0],
      yesterday.toISOString().split('T')[0],
      yesterday.toISOString().split('T')[0],
      dayBefore.toISOString().split('T')[0],
      dayBefore.toISOString().split('T')[0]
    ]);
    
    console.log('✅ Database initialized successfully!');
    console.log('\n📋 Sample Login Credentials:');
    console.log('👨‍💼 Admin: username=admin, password=admin123');
    console.log('👩‍🏫 Teacher: username=teacher, password=teacher123');
    console.log('👨‍🎓 Student: username=student, password=student123');
    console.log('\n🚀 You can now start the server with: npm start');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the initialization
initializeSchoolDatabase();
