const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all students
router.get('/', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', class_id = '', status = 'active' } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT s.*, c.class_name, c.grade_level, c.section,
             CONCAT(t.first_name, ' ', t.last_name) as class_teacher
      FROM students s
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN teachers t ON c.class_teacher_id = t.id
      WHERE s.status = ?
    `;
    let params = [status];

    if (search) {
      query += ` AND (s.first_name LIKE ? OR s.last_name LIKE ? OR s.student_id LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (class_id) {
      query += ` AND s.class_id = ?`;
      params.push(class_id);
    }

    query += ` ORDER BY s.first_name, s.last_name LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`;
    // params.push(parseInt(limit), parseInt(offset));

    const [students] = await pool.execute(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as total FROM students s WHERE s.status = ?`;
    let countParams = [status];

    if (search) {
      countQuery += ` AND (s.first_name LIKE ? OR s.last_name LIKE ? OR s.student_id LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (class_id) {
      countQuery += ` AND s.class_id = ?`;
      countParams.push(class_id);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        students,
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch students'
    });
  }
});

// Get student by ID
router.get('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [students] = await pool.execute(`
      SELECT s.*, c.class_name, c.grade_level, c.section,
             CONCAT(t.first_name, ' ', t.last_name) as class_teacher
      FROM students s
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN teachers t ON c.class_teacher_id = t.id
      WHERE s.id = ?
    `, [id]);

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    res.json({
      success: true,
      data: { student: students[0] }
    });
  } catch (error) {
    console.error('Get student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch student'
    });
  }
});

// Create new student
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('student_id').notEmpty().withMessage('Student ID is required'),
  body('first_name').notEmpty().withMessage('First name is required'),
  body('last_name').notEmpty().withMessage('Last name is required'),
  body('date_of_birth').isDate().withMessage('Valid date of birth is required'),
  body('gender').isIn(['male', 'female', 'other']).withMessage('Invalid gender'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('parent_phone').optional().isMobilePhone().withMessage('Invalid parent phone number'),
  body('parent_email').optional().isEmail().withMessage('Invalid parent email')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const {
      student_id, first_name, last_name, date_of_birth, gender,
      address, phone, parent_name, parent_phone, parent_email,
      class_id, enrollment_date
    } = req.body;

    // Check if student ID already exists
    const [existingStudents] = await pool.execute(
      'SELECT id FROM students WHERE student_id = ?',
      [student_id]
    );

    if (existingStudents.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Student ID already exists'
      });
    }

    // Insert new student
    const [result] = await pool.execute(`
      INSERT INTO students (
        student_id, first_name, last_name, date_of_birth, gender,
        address, phone, parent_name, parent_phone, parent_email,
        class_id, enrollment_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      student_id, first_name, last_name, date_of_birth, gender,
      address, phone, parent_name, parent_phone, parent_email,
      class_id, enrollment_date || new Date()
    ]);

    res.status(201).json({
      success: true,
      message: 'Student created successfully',
      data: { student_id: result.insertId }
    });
  } catch (error) {
    console.error('Create student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create student'
    });
  }
});

// Update student
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  body('first_name').optional().notEmpty().withMessage('First name cannot be empty'),
  body('last_name').optional().notEmpty().withMessage('Last name cannot be empty'),
  body('date_of_birth').optional().isDate().withMessage('Valid date of birth is required'),
  body('gender').optional().isIn(['male', 'female', 'other']).withMessage('Invalid gender'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('parent_phone').optional().isMobilePhone().withMessage('Invalid parent phone number'),
  body('parent_email').optional().isEmail().withMessage('Invalid parent email')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const updateFields = req.body;

    // Remove undefined fields
    Object.keys(updateFields).forEach(key => {
      if (updateFields[key] === undefined) {
        delete updateFields[key];
      }
    });

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    // Build dynamic update query
    const fields = Object.keys(updateFields);
    const values = Object.values(updateFields);
    const setClause = fields.map(field => `${field} = ?`).join(', ');

    await pool.execute(
      `UPDATE students SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    res.json({
      success: true,
      message: 'Student updated successfully'
    });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update student'
    });
  }
});

// Delete student (soft delete)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.execute(
      'UPDATE students SET status = ? WHERE id = ?',
      ['inactive', id]
    );

    res.json({
      success: true,
      message: 'Student deleted successfully'
    });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete student'
    });
  }
});

// Get student grades
router.get('/:id/grades', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { academic_year, semester } = req.query;

    let query = `
      SELECT g.*, s.subject_name, s.subject_code, c.class_name
      FROM grades g
      JOIN subjects s ON g.subject_id = s.id
      JOIN classes c ON g.class_id = c.id
      WHERE g.student_id = ?
    `;
    let params = [id];

    if (academic_year) {
      query += ` AND g.academic_year = ?`;
      params.push(academic_year);
    }

    if (semester) {
      query += ` AND g.semester = ?`;
      params.push(semester);
    }

    query += ` ORDER BY g.exam_date DESC`;

    const [grades] = await pool.execute(query, params);

    res.json({
      success: true,
      data: { grades }
    });
  } catch (error) {
    console.error('Get student grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch student grades'
    });
  }
});

// Get student attendance
router.get('/:id/attendance', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { start_date, end_date, subject_id } = req.query;

    let query = `
      SELECT a.*, s.subject_name, c.class_name,
             CONCAT(t.first_name, ' ', t.last_name) as marked_by_name
      FROM attendance a
      LEFT JOIN subjects s ON a.subject_id = s.id
      JOIN classes c ON a.class_id = c.id
      LEFT JOIN teachers t ON a.marked_by = t.id
      WHERE a.student_id = ?
    `;
    let params = [id];

    if (start_date) {
      query += ` AND a.attendance_date >= ?`;
      params.push(start_date);
    }

    if (end_date) {
      query += ` AND a.attendance_date <= ?`;
      params.push(end_date);
    }

    if (subject_id) {
      query += ` AND a.subject_id = ?`;
      params.push(subject_id);
    }

    query += ` ORDER BY a.attendance_date DESC`;

    const [attendance] = await pool.execute(query, params);

    res.json({
      success: true,
      data: { attendance }
    });
  } catch (error) {
    console.error('Get student attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch student attendance'
    });
  }
});

module.exports = router;
