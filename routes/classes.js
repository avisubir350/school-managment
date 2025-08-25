const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all classes
router.get('/', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', grade_level = '', status = 'active' } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT c.*, 
             CONCAT(t.first_name, ' ', t.last_name) as class_teacher_name,
             COUNT(s.id) as student_count
      FROM classes c
      LEFT JOIN teachers t ON c.class_teacher_id = t.id
      LEFT JOIN students s ON c.id = s.class_id AND s.status = 'active'
      WHERE c.status = ?
    `;
    let params = [status];

    if (search) {
      query += ` AND (c.class_name LIKE ? OR c.section LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (grade_level) {
      query += ` AND c.grade_level = ?`;
      params.push(grade_level);
    }

    query += ` GROUP BY c.id ORDER BY c.grade_level, c.section LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const [classes] = await pool.execute(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as total FROM classes c WHERE c.status = ?`;
    let countParams = [status];

    if (search) {
      countQuery += ` AND (c.class_name LIKE ? OR c.section LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`);
    }

    if (grade_level) {
      countQuery += ` AND c.grade_level = ?`;
      countParams.push(grade_level);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        classes,
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get classes error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch classes'
    });
  }
});

// Get class by ID
router.get('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [classes] = await pool.execute(`
      SELECT c.*, 
             CONCAT(t.first_name, ' ', t.last_name) as class_teacher_name,
             t.email as class_teacher_email,
             COUNT(s.id) as student_count
      FROM classes c
      LEFT JOIN teachers t ON c.class_teacher_id = t.id
      LEFT JOIN students s ON c.id = s.class_id AND s.status = 'active'
      WHERE c.id = ?
      GROUP BY c.id
    `, [id]);

    if (classes.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }

    // Get subjects for this class
    const [subjects] = await pool.execute(`
      SELECT s.*, cs.teacher_id, CONCAT(t.first_name, ' ', t.last_name) as teacher_name
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      LEFT JOIN teachers t ON cs.teacher_id = t.id
      WHERE cs.class_id = ? AND s.status = 'active'
      ORDER BY s.subject_name
    `, [id]);

    const classData = classes[0];
    classData.subjects = subjects;

    res.json({
      success: true,
      data: { class: classData }
    });
  } catch (error) {
    console.error('Get class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch class'
    });
  }
});

// Create new class
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('class_name').notEmpty().withMessage('Class name is required'),
  body('grade_level').isInt({ min: 1, max: 12 }).withMessage('Grade level must be between 1 and 12'),
  body('section').notEmpty().withMessage('Section is required'),
  body('max_students').optional().isInt({ min: 1 }).withMessage('Max students must be a positive integer'),
  body('academic_year').notEmpty().withMessage('Academic year is required')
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
      class_name, grade_level, section, class_teacher_id,
      max_students, academic_year
    } = req.body;

    // Check if class with same name, grade level, and section already exists
    const [existingClasses] = await pool.execute(
      'SELECT id FROM classes WHERE class_name = ? AND grade_level = ? AND section = ? AND academic_year = ?',
      [class_name, grade_level, section, academic_year]
    );

    if (existingClasses.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Class with same name, grade level, and section already exists for this academic year'
      });
    }

    // Insert new class
    const [result] = await pool.execute(`
      INSERT INTO classes (
        class_name, grade_level, section, class_teacher_id,
        max_students, academic_year
      ) VALUES (?, ?, ?, ?, ?, ?)
    `, [
      class_name, grade_level, section, class_teacher_id,
      max_students || 30, academic_year
    ]);

    res.status(201).json({
      success: true,
      message: 'Class created successfully',
      data: { class_id: result.insertId }
    });
  } catch (error) {
    console.error('Create class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create class'
    });
  }
});

// Update class
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  body('class_name').optional().notEmpty().withMessage('Class name cannot be empty'),
  body('grade_level').optional().isInt({ min: 1, max: 12 }).withMessage('Grade level must be between 1 and 12'),
  body('section').optional().notEmpty().withMessage('Section cannot be empty'),
  body('max_students').optional().isInt({ min: 1 }).withMessage('Max students must be a positive integer')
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
      `UPDATE classes SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    res.json({
      success: true,
      message: 'Class updated successfully'
    });
  } catch (error) {
    console.error('Update class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update class'
    });
  }
});

// Delete class (soft delete)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.execute(
      'UPDATE classes SET status = ? WHERE id = ?',
      ['inactive', id]
    );

    res.json({
      success: true,
      message: 'Class deleted successfully'
    });
  } catch (error) {
    console.error('Delete class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete class'
    });
  }
});

// Get students in a class
router.get('/:id/students', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status = 'active' } = req.query;

    const [students] = await pool.execute(`
      SELECT s.*, 
             DATEDIFF(CURDATE(), s.date_of_birth) / 365 as age
      FROM students s
      WHERE s.class_id = ? AND s.status = ?
      ORDER BY s.first_name, s.last_name
    `, [id, status]);

    res.json({
      success: true,
      data: { students }
    });
  } catch (error) {
    console.error('Get class students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch class students'
    });
  }
});

// Add subject to class
router.post('/:id/subjects', [
  authenticateToken,
  requireAdmin,
  body('subject_id').isInt().withMessage('Valid subject ID is required'),
  body('teacher_id').optional().isInt().withMessage('Valid teacher ID is required')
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
    const { subject_id, teacher_id } = req.body;

    // Check if subject is already assigned to this class
    const [existing] = await pool.execute(
      'SELECT id FROM class_subjects WHERE class_id = ? AND subject_id = ?',
      [id, subject_id]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Subject is already assigned to this class'
      });
    }

    // Insert new class-subject assignment
    await pool.execute(
      'INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?, ?, ?)',
      [id, subject_id, teacher_id]
    );

    res.status(201).json({
      success: true,
      message: 'Subject added to class successfully'
    });
  } catch (error) {
    console.error('Add subject to class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add subject to class'
    });
  }
});

// Remove subject from class
router.delete('/:id/subjects/:subject_id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id, subject_id } = req.params;

    await pool.execute(
      'DELETE FROM class_subjects WHERE class_id = ? AND subject_id = ?',
      [id, subject_id]
    );

    res.json({
      success: true,
      message: 'Subject removed from class successfully'
    });
  } catch (error) {
    console.error('Remove subject from class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove subject from class'
    });
  }
});

// Get class timetable/schedule
router.get('/:id/schedule', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [subjects] = await pool.execute(`
      SELECT s.id, s.subject_name, s.subject_code,
             CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
             t.id as teacher_id
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      LEFT JOIN teachers t ON cs.teacher_id = t.id
      WHERE cs.class_id = ? AND s.status = 'active'
      ORDER BY s.subject_name
    `, [id]);

    res.json({
      success: true,
      data: { schedule: subjects }
    });
  } catch (error) {
    console.error('Get class schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch class schedule'
    });
  }
});

module.exports = router;
