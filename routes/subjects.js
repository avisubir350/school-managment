const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all subjects
router.get('/', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', grade_level = '', status = 'active' } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT s.*,
             COUNT(DISTINCT cs.class_id) as classes_count,
             GROUP_CONCAT(DISTINCT CONCAT(t.first_name, ' ', t.last_name) SEPARATOR ', ') as teachers
      FROM subjects s
      LEFT JOIN class_subjects cs ON s.id = cs.subject_id
      LEFT JOIN teachers t ON cs.teacher_id = t.id
      WHERE s.status = ?
    `;
    let params = [status];

    if (search) {
      query += ` AND (s.subject_name LIKE ? OR s.subject_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (grade_level) {
      query += ` AND s.grade_level = ?`;
      params.push(grade_level);
    }

    query += ` GROUP BY s.id ORDER BY s.grade_level, s.subject_name LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`;
    // params.push(parseInt(limit), parseInt(offset));

    const [subjects] = await pool.execute(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as total FROM subjects s WHERE s.status = ?`;
    let countParams = [status];

    if (search) {
      countQuery += ` AND (s.subject_name LIKE ? OR s.subject_code LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`);
    }

    if (grade_level) {
      countQuery += ` AND s.grade_level = ?`;
      countParams.push(grade_level);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        subjects,
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subjects'
    });
  }
});

// Get subject by ID
router.get('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [subjects] = await pool.execute(`
      SELECT s.*,
             COUNT(DISTINCT cs.class_id) as classes_count
      FROM subjects s
      LEFT JOIN class_subjects cs ON s.id = cs.subject_id
      WHERE s.id = ?
      GROUP BY s.id
    `, [id]);

    if (subjects.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    // Get classes and teachers for this subject
    const [classTeachers] = await pool.execute(`
      SELECT c.id as class_id, c.class_name, c.section, c.grade_level,
             t.id as teacher_id, CONCAT(t.first_name, ' ', t.last_name) as teacher_name
      FROM class_subjects cs
      JOIN classes c ON cs.class_id = c.id
      LEFT JOIN teachers t ON cs.teacher_id = t.id
      WHERE cs.subject_id = ? AND c.status = 'active'
      ORDER BY c.grade_level, c.section
    `, [id]);

    const subject = subjects[0];
    subject.class_teachers = classTeachers;

    res.json({
      success: true,
      data: { subject }
    });
  } catch (error) {
    console.error('Get subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subject'
    });
  }
});

// Create new subject
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('subject_name').notEmpty().withMessage('Subject name is required'),
  body('subject_code').notEmpty().withMessage('Subject code is required'),
  body('grade_level').optional().isInt({ min: 1, max: 12 }).withMessage('Grade level must be between 1 and 12'),
  body('credits').optional().isInt({ min: 1 }).withMessage('Credits must be a positive integer')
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
      subject_name, subject_code, description, grade_level, credits
    } = req.body;

    // Check if subject code already exists
    const [existingSubjects] = await pool.execute(
      'SELECT id FROM subjects WHERE subject_code = ?',
      [subject_code]
    );

    if (existingSubjects.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Subject code already exists'
      });
    }

    // Insert new subject
    const [result] = await pool.execute(`
      INSERT INTO subjects (
        subject_name, subject_code, description, grade_level, credits
      ) VALUES (?, ?, ?, ?, ?)
    `, [
      subject_name, subject_code, description, grade_level, credits || 1
    ]);

    res.status(201).json({
      success: true,
      message: 'Subject created successfully',
      data: { subject_id: result.insertId }
    });
  } catch (error) {
    console.error('Create subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create subject'
    });
  }
});

// Update subject
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  body('subject_name').optional().notEmpty().withMessage('Subject name cannot be empty'),
  body('subject_code').optional().notEmpty().withMessage('Subject code cannot be empty'),
  body('grade_level').optional().isInt({ min: 1, max: 12 }).withMessage('Grade level must be between 1 and 12'),
  body('credits').optional().isInt({ min: 1 }).withMessage('Credits must be a positive integer')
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

    // Check if subject code is being updated and already exists
    if (updateFields.subject_code) {
      const [existingSubjects] = await pool.execute(
        'SELECT id FROM subjects WHERE subject_code = ? AND id != ?',
        [updateFields.subject_code, id]
      );

      if (existingSubjects.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Subject code already exists'
        });
      }
    }

    // Build dynamic update query
    const fields = Object.keys(updateFields);
    const values = Object.values(updateFields);
    const setClause = fields.map(field => `${field} = ?`).join(', ');

    await pool.execute(
      `UPDATE subjects SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    res.json({
      success: true,
      message: 'Subject updated successfully'
    });
  } catch (error) {
    console.error('Update subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update subject'
    });
  }
});

// Delete subject (soft delete)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if subject is assigned to any classes
    const [assignments] = await pool.execute(
      'SELECT COUNT(*) as count FROM class_subjects WHERE subject_id = ?',
      [id]
    );

    if (assignments[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete subject that is assigned to classes. Remove assignments first.'
      });
    }

    await pool.execute(
      'UPDATE subjects SET status = ? WHERE id = ?',
      ['inactive', id]
    );

    res.json({
      success: true,
      message: 'Subject deleted successfully'
    });
  } catch (error) {
    console.error('Delete subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete subject'
    });
  }
});

// Get subject statistics
router.get('/:id/statistics', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Get basic statistics
    const [stats] = await pool.execute(`
      SELECT 
        COUNT(DISTINCT cs.class_id) as total_classes,
        COUNT(DISTINCT cs.teacher_id) as total_teachers,
        COUNT(DISTINCT s.id) as total_students
      FROM class_subjects cs
      LEFT JOIN students s ON cs.class_id = s.class_id AND s.status = 'active'
      WHERE cs.subject_id = ?
    `, [id]);

    // Get grade distribution
    const [gradeDistribution] = await pool.execute(`
      SELECT 
        grade_letter,
        COUNT(*) as count,
        AVG(marks_obtained) as avg_marks
      FROM grades 
      WHERE subject_id = ? AND grade_letter IS NOT NULL
      GROUP BY grade_letter
      ORDER BY grade_letter
    `, [id]);

    // Get recent grades
    const [recentGrades] = await pool.execute(`
      SELECT 
        g.*,
        CONCAT(s.first_name, ' ', s.last_name) as student_name,
        c.class_name
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN classes c ON g.class_id = c.id
      WHERE g.subject_id = ?
      ORDER BY g.exam_date DESC
      LIMIT 10
    `, [id]);

    res.json({
      success: true,
      data: {
        statistics: stats[0],
        grade_distribution: gradeDistribution,
        recent_grades: recentGrades
      }
    });
  } catch (error) {
    console.error('Get subject statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subject statistics'
    });
  }
});

// Get subjects by grade level
router.get('/grade/:grade_level', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { grade_level } = req.params;
    const { status = 'active' } = req.query;

    const [subjects] = await pool.execute(`
      SELECT s.*,
             COUNT(DISTINCT cs.class_id) as classes_count
      FROM subjects s
      LEFT JOIN class_subjects cs ON s.id = cs.subject_id
      WHERE s.grade_level = ? AND s.status = ?
      GROUP BY s.id
      ORDER BY s.subject_name
    `, [grade_level, status]);

    res.json({
      success: true,
      data: { subjects }
    });
  } catch (error) {
    console.error('Get subjects by grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subjects by grade level'
    });
  }
});

module.exports = router;
