const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// Get attendance records
router.get('/', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      student_id = '', 
      class_id = '',
      subject_id = '',
      start_date = '',
      end_date = '',
      status = ''
    } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT a.*,
             CONCAT(s.first_name, ' ', s.last_name) as student_name,
             s.student_id as student_number,
             c.class_name,
             c.section,
             sub.subject_name,
             CONCAT(t.first_name, ' ', t.last_name) as marked_by_name
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      JOIN classes c ON a.class_id = c.id
      LEFT JOIN subjects sub ON a.subject_id = sub.id
      LEFT JOIN teachers t ON a.marked_by = t.id
      WHERE 1=1
    `;
    let params = [];

    if (student_id) {
      query += ` AND a.student_id = ?`;
      params.push(student_id);
    }

    if (class_id) {
      query += ` AND a.class_id = ?`;
      params.push(class_id);
    }

    if (subject_id) {
      query += ` AND a.subject_id = ?`;
      params.push(subject_id);
    }

    if (start_date) {
      query += ` AND a.attendance_date >= ?`;
      params.push(start_date);
    }

    if (end_date) {
      query += ` AND a.attendance_date <= ?`;
      params.push(end_date);
    }

    if (status) {
      query += ` AND a.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY a.attendance_date DESC, s.first_name, s.last_name LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const [attendance] = await pool.execute(query, params);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      JOIN classes c ON a.class_id = c.id
      LEFT JOIN subjects sub ON a.subject_id = sub.id
      WHERE 1=1
    `;
    let countParams = [];

    if (student_id) {
      countQuery += ` AND a.student_id = ?`;
      countParams.push(student_id);
    }

    if (class_id) {
      countQuery += ` AND a.class_id = ?`;
      countParams.push(class_id);
    }

    if (subject_id) {
      countQuery += ` AND a.subject_id = ?`;
      countParams.push(subject_id);
    }

    if (start_date) {
      countQuery += ` AND a.attendance_date >= ?`;
      countParams.push(start_date);
    }

    if (end_date) {
      countQuery += ` AND a.attendance_date <= ?`;
      countParams.push(end_date);
    }

    if (status) {
      countQuery += ` AND a.status = ?`;
      countParams.push(status);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        attendance,
        pagination: {
          current_page: parseInt(page),
          total_pages: Math.ceil(total / limit),
          total_records: total,
          per_page: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch attendance records'
    });
  }
});

// Get attendance by ID
router.get('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [attendance] = await pool.execute(`
      SELECT a.*,
             CONCAT(s.first_name, ' ', s.last_name) as student_name,
             s.student_id as student_number,
             c.class_name,
             c.section,
             sub.subject_name,
             CONCAT(t.first_name, ' ', t.last_name) as marked_by_name
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      JOIN classes c ON a.class_id = c.id
      LEFT JOIN subjects sub ON a.subject_id = sub.id
      LEFT JOIN teachers t ON a.marked_by = t.id
      WHERE a.id = ?
    `, [id]);

    if (attendance.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found'
      });
    }

    res.json({
      success: true,
      data: { attendance: attendance[0] }
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch attendance record'
    });
  }
});

// Mark attendance for a single student
router.post('/', [
  authenticateToken,
  requireTeacherOrAdmin,
  body('student_id').isInt().withMessage('Valid student ID is required'),
  body('class_id').isInt().withMessage('Valid class ID is required'),
  body('attendance_date').isDate().withMessage('Valid attendance date is required'),
  body('status').isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid attendance status')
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
      student_id, class_id, subject_id, attendance_date,
      status, remarks
    } = req.body;

    // Check if attendance already exists for this date
    const [existingAttendance] = await pool.execute(`
      SELECT id FROM attendance 
      WHERE student_id = ? AND class_id = ? AND attendance_date = ?
      ${subject_id ? 'AND subject_id = ?' : 'AND subject_id IS NULL'}
    `, subject_id ? [student_id, class_id, attendance_date, subject_id] : [student_id, class_id, attendance_date]);

    if (existingAttendance.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Attendance already marked for this date'
      });
    }

    // Insert new attendance record
    const [result] = await pool.execute(`
      INSERT INTO attendance (
        student_id, class_id, subject_id, attendance_date,
        status, remarks, marked_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      student_id, class_id, subject_id, attendance_date,
      status, remarks, req.user.id
    ]);

    res.status(201).json({
      success: true,
      message: 'Attendance marked successfully',
      data: { attendance_id: result.insertId }
    });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark attendance'
    });
  }
});

// Mark attendance for multiple students (bulk)
router.post('/bulk', [
  authenticateToken,
  requireTeacherOrAdmin,
  body('class_id').isInt().withMessage('Valid class ID is required'),
  body('attendance_date').isDate().withMessage('Valid attendance date is required'),
  body('attendance_records').isArray().withMessage('Attendance records must be an array'),
  body('attendance_records.*.student_id').isInt().withMessage('Valid student ID is required'),
  body('attendance_records.*.status').isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid attendance status')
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
      class_id, subject_id, attendance_date, attendance_records
    } = req.body;

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      const insertedRecords = [];

      for (const record of attendance_records) {
        const { student_id, status, remarks } = record;

        // Check if attendance already exists
        const [existing] = await connection.execute(`
          SELECT id FROM attendance 
          WHERE student_id = ? AND class_id = ? AND attendance_date = ?
          ${subject_id ? 'AND subject_id = ?' : 'AND subject_id IS NULL'}
        `, subject_id ? [student_id, class_id, attendance_date, subject_id] : [student_id, class_id, attendance_date]);

        if (existing.length === 0) {
          // Insert new attendance record
          const [result] = await connection.execute(`
            INSERT INTO attendance (
              student_id, class_id, subject_id, attendance_date,
              status, remarks, marked_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `, [
            student_id, class_id, subject_id, attendance_date,
            status, remarks, req.user.id
          ]);

          insertedRecords.push({
            attendance_id: result.insertId,
            student_id,
            status
          });
        }
      }

      await connection.commit();
      connection.release();

      res.status(201).json({
        success: true,
        message: `Attendance marked for ${insertedRecords.length} students`,
        data: { inserted_records: insertedRecords }
      });
    } catch (error) {
      await connection.rollback();
      connection.release();
      throw error;
    }
  } catch (error) {
    console.error('Bulk mark attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark bulk attendance'
    });
  }
});

// Update attendance
router.put('/:id', [
  authenticateToken,
  requireTeacherOrAdmin,
  body('status').optional().isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid attendance status')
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
    const { status, remarks } = req.body;

    const updateFields = [];
    const updateValues = [];

    if (status) {
      updateFields.push('status = ?');
      updateValues.push(status);
    }

    if (remarks !== undefined) {
      updateFields.push('remarks = ?');
      updateValues.push(remarks);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updateValues.push(id);

    await pool.execute(
      `UPDATE attendance SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    res.json({
      success: true,
      message: 'Attendance updated successfully'
    });
  } catch (error) {
    console.error('Update attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update attendance'
    });
  }
});

// Delete attendance record
router.delete('/:id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.execute('DELETE FROM attendance WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Attendance record deleted successfully'
    });
  } catch (error) {
    console.error('Delete attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete attendance record'
    });
  }
});

// Get attendance statistics for a class
router.get('/statistics/class/:class_id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { class_id } = req.params;
    const { start_date, end_date, subject_id } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_records,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
        SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count,
        SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count,
        SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) as excused_count,
        ROUND((SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as attendance_percentage
      FROM attendance a
      WHERE a.class_id = ?
    `;
    let params = [class_id];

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

    const [statistics] = await pool.execute(query, params);

    // Get daily attendance summary
    let dailyQuery = `
      SELECT 
        attendance_date,
        COUNT(*) as total_students,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
        ROUND((SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as daily_percentage
      FROM attendance a
      WHERE a.class_id = ?
    `;
    let dailyParams = [class_id];

    if (start_date) {
      dailyQuery += ` AND a.attendance_date >= ?`;
      dailyParams.push(start_date);
    }

    if (end_date) {
      dailyQuery += ` AND a.attendance_date <= ?`;
      dailyParams.push(end_date);
    }

    if (subject_id) {
      dailyQuery += ` AND a.subject_id = ?`;
      dailyParams.push(subject_id);
    }

    dailyQuery += ` GROUP BY attendance_date ORDER BY attendance_date DESC LIMIT 30`;

    const [dailyStats] = await pool.execute(dailyQuery, dailyParams);

    res.json({
      success: true,
      data: {
        overall_statistics: statistics[0],
        daily_statistics: dailyStats
      }
    });
  } catch (error) {
    console.error('Get attendance statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch attendance statistics'
    });
  }
});

// Get attendance statistics for a student
router.get('/statistics/student/:student_id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { student_id } = req.params;
    const { start_date, end_date, subject_id } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_records,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
        SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count,
        SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count,
        SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) as excused_count,
        ROUND((SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as attendance_percentage
      FROM attendance a
      WHERE a.student_id = ?
    `;
    let params = [student_id];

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

    const [statistics] = await pool.execute(query, params);

    // Get subject-wise attendance
    let subjectQuery = `
      SELECT 
        sub.subject_name,
        COUNT(*) as total_records,
        SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
        ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as subject_percentage
      FROM attendance a
      LEFT JOIN subjects sub ON a.subject_id = sub.id
      WHERE a.student_id = ?
    `;
    let subjectParams = [student_id];

    if (start_date) {
      subjectQuery += ` AND a.attendance_date >= ?`;
      subjectParams.push(start_date);
    }

    if (end_date) {
      subjectQuery += ` AND a.attendance_date <= ?`;
      subjectParams.push(end_date);
    }

    subjectQuery += ` GROUP BY a.subject_id, sub.subject_name ORDER BY sub.subject_name`;

    const [subjectStats] = await pool.execute(subjectQuery, subjectParams);

    res.json({
      success: true,
      data: {
        overall_statistics: statistics[0],
        subject_statistics: subjectStats
      }
    });
  } catch (error) {
    console.error('Get student attendance statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch student attendance statistics'
    });
  }
});

// Get attendance report for a date range
router.get('/report/class/:class_id', authenticateToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { class_id } = req.params;
    const { start_date, end_date, subject_id } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'Start date and end date are required'
      });
    }

    let query = `
      SELECT 
        s.id as student_id,
        CONCAT(s.first_name, ' ', s.last_name) as student_name,
        s.student_id as student_number,
        COUNT(*) as total_days,
        SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_days,
        SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_days,
        SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_days,
        SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) as excused_days,
        ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as attendance_percentage
      FROM students s
      LEFT JOIN attendance a ON s.id = a.student_id 
        AND a.class_id = ? 
        AND a.attendance_date BETWEEN ? AND ?
    `;
    let params = [class_id, start_date, end_date];

    if (subject_id) {
      query += ` AND a.subject_id = ?`;
      params.push(subject_id);
    }

    query += `
      WHERE s.class_id = ? AND s.status = 'active'
      GROUP BY s.id, s.first_name, s.last_name, s.student_id
      ORDER BY s.first_name, s.last_name
    `;
    params.push(class_id);

    const [report] = await pool.execute(query, params);

    res.json({
      success: true,
      data: {
        report,
        period: {
          start_date,
          end_date,
          class_id,
          subject_id
        }
      }
    });
  } catch (error) {
    console.error('Get attendance report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate attendance report'
    });
  }
});

module.exports = router;
