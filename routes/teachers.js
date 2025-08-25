const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all teachers
router.get('/', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', status = 'active' } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT t.*, 
             GROUP_CONCAT(DISTINCT CONCAT(c.class_name, ' (', c.section, ')') SEPARATOR ', ') as classes_taught
      FROM teachers t
      LEFT JOIN classes c ON t.id = c.class_teacher_id
      WHERE t.status = ?
    `;
    let params = [status];

    if (search) {
      query += ` AND (t.first_name LIKE ? OR t.last_name LIKE ? OR t.teacher_id LIKE ? OR t.email LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ` GROUP BY t.id ORDER BY t.first_name, t.last_name LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`;
    // params.push(parseInt(limit), parseInt(offset));

    const [teachers] = await pool.execute(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as total FROM teachers t WHERE t.status = ?`;
    let countParams = [status];

    if (search) {
      countQuery += ` AND (t.first_name LIKE ? OR t.last_name LIKE ? OR t.teacher_id LIKE ? OR t.email LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        teachers,
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get teachers error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teachers'
    });
  }
});

// Get teacher by ID
router.get('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [teachers] = await pool.execute(`
      SELECT t.*,
             GROUP_CONCAT(DISTINCT CONCAT(c.class_name, ' (', c.section, ')') SEPARATOR ', ') as classes_taught
      FROM teachers t
      LEFT JOIN classes c ON t.id = c.class_teacher_id
      WHERE t.id = ?
      GROUP BY t.id
    `, [id]);

    if (teachers.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    // Get subjects taught by this teacher
    const [subjects] = await pool.execute(`
      SELECT DISTINCT s.id, s.subject_name, s.subject_code, c.class_name, c.section
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      JOIN classes c ON cs.class_id = c.id
      WHERE cs.teacher_id = ?
    `, [id]);

    const teacher = teachers[0];
    teacher.subjects_taught = subjects;

    res.json({
      success: true,
      data: { teacher }
    });
  } catch (error) {
    console.error('Get teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teacher'
    });
  }
});

// Create new teacher
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('teacher_id').notEmpty().withMessage('Teacher ID is required'),
  body('first_name').notEmpty().withMessage('First name is required'),
  body('last_name').notEmpty().withMessage('Last name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('qualification').notEmpty().withMessage('Qualification is required'),
  body('experience_years').isInt({ min: 0 }).withMessage('Experience years must be a positive integer'),
  body('salary').isFloat({ min: 0 }).withMessage('Salary must be a positive number')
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
      teacher_id, first_name, last_name, date_of_birth, gender,
      address, phone, email, qualification, experience_years,
      salary, hire_date
    } = req.body;

    // Check if teacher ID or email already exists
    const [existingTeachers] = await pool.execute(
      'SELECT id FROM teachers WHERE teacher_id = ? OR email = ?',
      [teacher_id, email]
    );

    if (existingTeachers.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Teacher ID or email already exists'
      });
    }

    // Insert new teacher
    const [result] = await pool.execute(`
      INSERT INTO teachers (
        teacher_id, first_name, last_name, date_of_birth, gender,
        address, phone, email, qualification, experience_years,
        salary, hire_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      teacher_id, first_name, last_name, date_of_birth, gender,
      address, phone, email, qualification, experience_years,
      salary, hire_date || new Date()
    ]);

    res.status(201).json({
      success: true,
      message: 'Teacher created successfully',
      data: { teacher_id: result.insertId }
    });
  } catch (error) {
    console.error('Create teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create teacher'
    });
  }
});

// Update teacher
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  body('first_name').optional().notEmpty().withMessage('First name cannot be empty'),
  body('last_name').optional().notEmpty().withMessage('Last name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('experience_years').optional().isInt({ min: 0 }).withMessage('Experience years must be a positive integer'),
  body('salary').optional().isFloat({ min: 0 }).withMessage('Salary must be a positive number')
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

    // Check if email is being updated and already exists
    if (updateFields.email) {
      const [existingTeachers] = await pool.execute(
        'SELECT id FROM teachers WHERE email = ? AND id != ?',
        [updateFields.email, id]
      );

      if (existingTeachers.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    // Build dynamic update query
    const fields = Object.keys(updateFields);
    const values = Object.values(updateFields);
    const setClause = fields.map(field => `${field} = ?`).join(', ');

    await pool.execute(
      `UPDATE teachers SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    res.json({
      success: true,
      message: 'Teacher updated successfully'
    });
  } catch (error) {
    console.error('Update teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update teacher'
    });
  }
});

// Delete teacher (soft delete)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.execute(
      'UPDATE teachers SET status = ? WHERE id = ?',
      ['inactive', id]
    );

    res.json({
      success: true,
      message: 'Teacher deleted successfully'
    });
  } catch (error) {
    console.error('Delete teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete teacher'
    });
  }
});

// Get teacher's classes
router.get('/:id/classes', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [classes] = await pool.execute(`
      SELECT c.*, COUNT(s.id) as student_count
      FROM classes c
      LEFT JOIN students s ON c.id = s.class_id AND s.status = 'active'
      WHERE c.class_teacher_id = ? AND c.status = 'active'
      GROUP BY c.id
      ORDER BY c.grade_level, c.section
    `, [id]);

    res.json({
      success: true,
      data: { classes }
    });
  } catch (error) {
    console.error('Get teacher classes error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teacher classes'
    });
  }
});

// Get teacher's subjects
router.get('/:id/subjects', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [subjects] = await pool.execute(`
      SELECT DISTINCT s.*, c.id as class_id, c.class_name, c.section, c.grade_level
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      JOIN classes c ON cs.class_id = c.id
      WHERE cs.teacher_id = ? AND s.status = 'active' AND c.status = 'active'
      ORDER BY c.grade_level, c.section, s.subject_name
    `, [id]);

    res.json({
      success: true,
      data: { subjects }
    });
  } catch (error) {
    console.error('Get teacher subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teacher subjects'
    });
  }
});

// Assign subject to teacher
router.post('/:id/subjects', [
  authenticateToken,
  requireAdmin,
  body('class_id').isInt().withMessage('Valid class ID is required'),
  body('subject_id').isInt().withMessage('Valid subject ID is required')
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
    const { class_id, subject_id } = req.body;

    // Check if assignment already exists
    const [existing] = await pool.execute(
      'SELECT id FROM class_subjects WHERE class_id = ? AND subject_id = ?',
      [class_id, subject_id]
    );

    if (existing.length > 0) {
      // Update existing assignment
      await pool.execute(
        'UPDATE class_subjects SET teacher_id = ? WHERE class_id = ? AND subject_id = ?',
        [id, class_id, subject_id]
      );
    } else {
      // Create new assignment
      await pool.execute(
        'INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?, ?, ?)',
        [class_id, subject_id, id]
      );
    }

    res.json({
      success: true,
      message: 'Subject assigned to teacher successfully'
    });
  } catch (error) {
    console.error('Assign subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to assign subject to teacher'
    });
  }
});

module.exports = router;
