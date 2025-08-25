const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// Helper function to calculate grade letter
function calculateGradeLetter(percentage) {
  if (percentage >= 90) return 'A+';
  if (percentage >= 85) return 'A';
  if (percentage >= 80) return 'A-';
  if (percentage >= 75) return 'B+';
  if (percentage >= 70) return 'B';
  if (percentage >= 65) return 'B-';
  if (percentage >= 60) return 'C+';
  if (percentage >= 55) return 'C';
  if (percentage >= 50) return 'C-';
  if (percentage >= 45) return 'D';
  return 'F';
}

// Get all grades
router.get('/', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      student_id = '', 
      subject_id = '', 
      class_id = '',
      exam_type = '',
      academic_year = '',
      semester = ''
    } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT g.*,
             CONCAT(s.first_name, ' ', s.last_name) as student_name,
             s.student_id as student_number,
             sub.subject_name,
             sub.subject_code,
             c.class_name,
             c.section,
             ROUND((g.marks_obtained / g.total_marks) * 100, 2) as percentage
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN subjects sub ON g.subject_id = sub.id
      JOIN classes c ON g.class_id = c.id
      WHERE 1=1
    `;
    let params = [];

    if (student_id) {
      query += ` AND g.student_id = ?`;
      params.push(student_id);
    }

    if (subject_id) {
      query += ` AND g.subject_id = ?`;
      params.push(subject_id);
    }

    if (class_id) {
      query += ` AND g.class_id = ?`;
      params.push(class_id);
    }

    if (exam_type) {
      query += ` AND g.exam_type = ?`;
      params.push(exam_type);
    }

    if (academic_year) {
      query += ` AND g.academic_year = ?`;
      params.push(academic_year);
    }

    if (semester) {
      query += ` AND g.semester = ?`;
      params.push(semester);
    }

    query += ` ORDER BY g.exam_date DESC, s.first_name, s.last_name LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const [grades] = await pool.execute(query, params);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN subjects sub ON g.subject_id = sub.id
      JOIN classes c ON g.class_id = c.id
      WHERE 1=1
    `;
    let countParams = [];

    if (student_id) {
      countQuery += ` AND g.student_id = ?`;
      countParams.push(student_id);
    }

    if (subject_id) {
      countQuery += ` AND g.subject_id = ?`;
      countParams.push(subject_id);
    }

    if (class_id) {
      countQuery += ` AND g.class_id = ?`;
      countParams.push(class_id);
    }

    if (exam_type) {
      countQuery += ` AND g.exam_type = ?`;
      countParams.push(exam_type);
    }

    if (academic_year) {
      countQuery += ` AND g.academic_year = ?`;
      countParams.push(academic_year);
    }

    if (semester) {
      countQuery += ` AND g.semester = ?`;
      countParams.push(semester);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        grades,
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch grades'
    });
  }
});

// Get grade by ID
router.get('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [grades] = await pool.execute(`
      SELECT g.*,
             CONCAT(s.first_name, ' ', s.last_name) as student_name,
             s.student_id as student_number,
             sub.subject_name,
             sub.subject_code,
             c.class_name,
             c.section,
             ROUND((g.marks_obtained / g.total_marks) * 100, 2) as percentage
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN subjects sub ON g.subject_id = sub.id
      JOIN classes c ON g.class_id = c.id
      WHERE g.id = ?
    `, [id]);

    if (grades.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Grade not found'
      });
    }

    res.json({
      success: true,
      data: { grade: grades[0] }
    });
  } catch (error) {
    console.error('Get grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch grade'
    });
  }
});

// Create new grade
router.post('/', [
  authenticateToken,
  requireTeacherOrAdmin,
  body('student_id').isInt().withMessage('Valid student ID is required'),
  body('subject_id').isInt().withMessage('Valid subject ID is required'),
  body('class_id').isInt().withMessage('Valid class ID is required'),
  body('exam_type').isIn(['quiz', 'midterm', 'final', 'assignment', 'project']).withMessage('Invalid exam type'),
  body('marks_obtained').isFloat({ min: 0 }).withMessage('Marks obtained must be a positive number'),
  body('total_marks').isFloat({ min: 0.1 }).withMessage('Total marks must be greater than 0'),
  body('exam_date').isDate().withMessage('Valid exam date is required'),
  body('academic_year').notEmpty().withMessage('Academic year is required'),
  body('semester').notEmpty().withMessage('Semester is required')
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
      student_id, subject_id, class_id, exam_type,
      marks_obtained, total_marks, exam_date,
      academic_year, semester
    } = req.body;

    // Validate marks
    if (marks_obtained > total_marks) {
      return res.status(400).json({
        success: false,
        message: 'Marks obtained cannot be greater than total marks'
      });
    }

    // Calculate percentage and grade letter
    const percentage = (marks_obtained / total_marks) * 100;
    const grade_letter = calculateGradeLetter(percentage);

    // Check if grade already exists for this combination
    const [existingGrades] = await pool.execute(`
      SELECT id FROM grades 
      WHERE student_id = ? AND subject_id = ? AND class_id = ? 
      AND exam_type = ? AND academic_year = ? AND semester = ?
    `, [student_id, subject_id, class_id, exam_type, academic_year, semester]);

    if (existingGrades.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Grade already exists for this student, subject, and exam type'
      });
    }

    // Insert new grade
    const [result] = await pool.execute(`
      INSERT INTO grades (
        student_id, subject_id, class_id, exam_type,
        marks_obtained, total_marks, grade_letter,
        exam_date, academic_year, semester
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      student_id, subject_id, class_id, exam_type,
      marks_obtained, total_marks, grade_letter,
      exam_date, academic_year, semester
    ]);

    res.status(201).json({
      success: true,
      message: 'Grade created successfully',
      data: { 
        grade_id: result.insertId,
        percentage: percentage.toFixed(2),
        grade_letter
      }
    });
  } catch (error) {
    console.error('Create grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create grade'
    });
  }
});

// Update grade
router.put('/:id', [
  authenticateToken,
  requireTeacherOrAdmin,
  body('marks_obtained').optional().isFloat({ min: 0 }).withMessage('Marks obtained must be a positive number'),
  body('total_marks').optional().isFloat({ min: 0.1 }).withMessage('Total marks must be greater than 0'),
  body('exam_date').optional().isDate().withMessage('Valid exam date is required')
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
    const { marks_obtained, total_marks, exam_date } = req.body;

    // Get current grade data
    const [currentGrade] = await pool.execute(
      'SELECT marks_obtained, total_marks FROM grades WHERE id = ?',
      [id]
    );

    if (currentGrade.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Grade not found'
      });
    }

    const current = currentGrade[0];
    const newMarksObtained = marks_obtained !== undefined ? marks_obtained : current.marks_obtained;
    const newTotalMarks = total_marks !== undefined ? total_marks : current.total_marks;

    // Validate marks
    if (newMarksObtained > newTotalMarks) {
      return res.status(400).json({
        success: false,
        message: 'Marks obtained cannot be greater than total marks'
      });
    }

    // Calculate new percentage and grade letter
    const percentage = (newMarksObtained / newTotalMarks) * 100;
    const grade_letter = calculateGradeLetter(percentage);

    // Build update query
    let updateFields = [];
    let updateValues = [];

    if (marks_obtained !== undefined) {
      updateFields.push('marks_obtained = ?');
      updateValues.push(marks_obtained);
    }

    if (total_marks !== undefined) {
      updateFields.push('total_marks = ?');
      updateValues.push(total_marks);
    }

    if (exam_date !== undefined) {
      updateFields.push('exam_date = ?');
      updateValues.push(exam_date);
    }

    // Always update grade letter if marks changed
    if (marks_obtained !== undefined || total_marks !== undefined) {
      updateFields.push('grade_letter = ?');
      updateValues.push(grade_letter);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updateValues.push(id);

    await pool.execute(
      `UPDATE grades SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    res.json({
      success: true,
      message: 'Grade updated successfully',
      data: {
        percentage: percentage.toFixed(2),
        grade_letter
      }
    });
  } catch (error) {
    console.error('Update grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update grade'
    });
  }
});

// Delete grade
router.delete('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.execute('DELETE FROM grades WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Grade deleted successfully'
    });
  } catch (error) {
    console.error('Delete grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete grade'
    });
  }
});

// Get grade statistics for a class and subject
router.get('/statistics/class/:class_id/subject/:subject_id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { class_id, subject_id } = req.params;
    const { exam_type, academic_year, semester } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_students,
        AVG(marks_obtained) as average_marks,
        MAX(marks_obtained) as highest_marks,
        MIN(marks_obtained) as lowest_marks,
        AVG((marks_obtained / total_marks) * 100) as average_percentage
      FROM grades g
      WHERE g.class_id = ? AND g.subject_id = ?
    `;
    let params = [class_id, subject_id];

    if (exam_type) {
      query += ` AND g.exam_type = ?`;
      params.push(exam_type);
    }

    if (academic_year) {
      query += ` AND g.academic_year = ?`;
      params.push(academic_year);
    }

    if (semester) {
      query += ` AND g.semester = ?`;
      params.push(semester);
    }

    const [statistics] = await pool.execute(query, params);

    // Get grade distribution
    let gradeQuery = `
      SELECT 
        grade_letter,
        COUNT(*) as count
      FROM grades g
      WHERE g.class_id = ? AND g.subject_id = ?
    `;
    let gradeParams = [class_id, subject_id];

    if (exam_type) {
      gradeQuery += ` AND g.exam_type = ?`;
      gradeParams.push(exam_type);
    }

    if (academic_year) {
      gradeQuery += ` AND g.academic_year = ?`;
      gradeParams.push(academic_year);
    }

    if (semester) {
      gradeQuery += ` AND g.semester = ?`;
      gradeParams.push(semester);
    }

    gradeQuery += ` GROUP BY grade_letter ORDER BY grade_letter`;

    const [gradeDistribution] = await pool.execute(gradeQuery, gradeParams);

    res.json({
      success: true,
      data: {
        statistics: statistics[0],
        grade_distribution: gradeDistribution
      }
    });
  } catch (error) {
    console.error('Get grade statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch grade statistics'
    });
  }
});

// Get student report card
router.get('/report-card/student/:student_id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { student_id } = req.params;
    const { academic_year, semester } = req.query;

    // Get student info
    const [students] = await pool.execute(`
      SELECT s.*, c.class_name, c.section, c.grade_level
      FROM students s
      JOIN classes c ON s.class_id = c.id
      WHERE s.id = ?
    `, [student_id]);

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Get grades
    let gradeQuery = `
      SELECT g.*, sub.subject_name, sub.subject_code,
             ROUND((g.marks_obtained / g.total_marks) * 100, 2) as percentage
      FROM grades g
      JOIN subjects sub ON g.subject_id = sub.id
      WHERE g.student_id = ?
    `;
    let gradeParams = [student_id];

    if (academic_year) {
      gradeQuery += ` AND g.academic_year = ?`;
      gradeParams.push(academic_year);
    }

    if (semester) {
      gradeQuery += ` AND g.semester = ?`;
      gradeParams.push(semester);
    }

    gradeQuery += ` ORDER BY sub.subject_name, g.exam_type`;

    const [grades] = await pool.execute(gradeQuery, gradeParams);

    // Calculate overall statistics
    const totalMarks = grades.reduce((sum, grade) => sum + parseFloat(grade.marks_obtained), 0);
    const totalPossible = grades.reduce((sum, grade) => sum + parseFloat(grade.total_marks), 0);
    const overallPercentage = totalPossible > 0 ? (totalMarks / totalPossible) * 100 : 0;
    const overallGrade = calculateGradeLetter(overallPercentage);

    res.json({
      success: true,
      data: {
        student: students[0],
        grades,
        summary: {
          total_marks: totalMarks,
          total_possible: totalPossible,
          overall_percentage: overallPercentage.toFixed(2),
          overall_grade: overallGrade,
          total_subjects: [...new Set(grades.map(g => g.subject_id))].length
        }
      }
    });
  } catch (error) {
    console.error('Get report card error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch report card'
    });
  }
});

module.exports = router;
