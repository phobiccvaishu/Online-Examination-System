const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const axios = require('axios');

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Global Logger
app.use((req, res, next) => {
    const silentUrls = ['/api/proxy/analyze', '/api/ai/alert', '/api/ai/behavior-log'];
    if (!silentUrls.includes(req.url)) {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    }
    next();
});

// Database Connection
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
});

// Verify connection
pool.getConnection()
    .then(conn => {
        console.log('Database Connected Successfully');
        conn.release();
    })
    .catch(err => {
        console.error('Database Connection Failed:', err.message);
    });

// Middleware for JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

const isAdmin = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).send('Admin access required');
    }
};

// --- AUTH APIs ---

// Student Login
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await pool.execute('SELECT student_id, name FROM student WHERE email = ? AND password = ?', [email, password]);
        if (rows.length > 0) {
            const user = { id: rows[0].student_id, name: rows[0].name, role: 'student' };
            const token = jwt.sign(user, process.env.JWT_SECRET);
            res.json({ token, user });
        } else {
            res.status(401).send('Invalid credentials');
        }
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// Admin Login
app.post('/api/admin/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const [rows] = await pool.execute('SELECT * FROM admin WHERE email = ? OR name = ?', [username, username]);
        if (rows.length > 0) {
            const isMatch = password === rows[0].password || await bcrypt.compare(password, rows[0].password).catch(() => false);
            
            if (isMatch) {
                const user = { id: rows[0].admin_id, username: rows[0].name || rows[0].email, role: 'admin' };
                const token = jwt.sign(user, process.env.JWT_SECRET);
                res.json({ token, user });
            } else {
                res.status(401).send('Invalid password');
            }
        } else {
            res.status(401).send('Admin not found');
        }
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// --- STUDENT MANAGEMENT ---
app.get('/api/students', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT student_id, name, email FROM student');
        res.json(rows);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/api/students', authenticateToken, isAdmin, async (req, res) => {
    const { name, email, password } = req.body;
    try {
        await pool.execute('INSERT INTO student (name, email, password) VALUES (?, ?, ?)', [name, email, password]);
        res.status(201).json({ message: 'Student added successfully' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.put('/api/students/:id', authenticateToken, isAdmin, async (req, res) => {
    const { name, email, password } = req.body;
    try {
        await pool.execute('UPDATE student SET name = ?, email = ?, password = ? WHERE student_id = ?', [name, email, password, req.params.id]);
        res.json({ message: 'Student updated successfully' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.delete('/api/students/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        await pool.execute('DELETE FROM student WHERE student_id = ?', [req.params.id]);
        res.json({ message: 'Student deleted successfully' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// --- EXAM APIs ---
// --- EXAM MANAGEMENT ---

// Get All Exams (Unified with Taken Status for Students)
app.get('/api/exams', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        if (req.user.role === 'admin') {
            const [rows] = await pool.execute('SELECT * FROM exam ORDER BY exam_date DESC');
            return res.json(rows);
        }
        
        // Student view: detect already taken exams and their status
        const [rows] = await pool.execute(`
            SELECT e.*, 
            r.status as result_status,
            IF(r.result_id IS NOT NULL, 1, 0) as already_taken
            FROM exam e
            LEFT JOIN result r ON e.exam_id = r.exam_id AND r.student_id = ?
            ORDER BY e.exam_date DESC
        `, [userId]);
        
        const normalizedExams = rows.map(exam => ({
            ...exam,
            already_taken: !!exam.already_taken,
            is_disqualified: exam.result_status === 'Disqualified'
        }));
        res.json(normalizedExams);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// Get Specific Exam Details
app.get('/api/exams/:id', authenticateToken, async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM exam WHERE exam_id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).send('Exam not found');
        res.json(rows[0]);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/api/exams', authenticateToken, isAdmin, async (req, res) => {
    const { exam_name, exam_duration, total_marks, exam_date } = req.body;
    try {
        const finalDate = (exam_date && exam_date !== '') ? exam_date : new Date().toISOString().split('T')[0];
        await pool.execute('INSERT INTO exam (exam_name, exam_duration, total_marks, exam_date, admin_id) VALUES (?, ?, ?, ?, ?)', 
            [exam_name || 'Untitled Exam', exam_duration || 60, total_marks || 100, finalDate, req.user.id]);
        res.status(201).json({ message: 'Exam created' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.put('/api/exams/:id', authenticateToken, isAdmin, async (req, res) => {
    const { exam_name, exam_duration, total_marks, exam_date } = req.body;
    try {
        const finalDate = (exam_date && exam_date !== '') ? exam_date : new Date().toISOString().split('T')[0];
        await pool.execute('UPDATE exam SET exam_name = ?, exam_duration = ?, total_marks = ?, exam_date = ? WHERE exam_id = ?', 
            [exam_name, exam_duration, total_marks || 100, finalDate, req.params.id]);
        res.json({ message: 'Exam updated' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// Force Delete Exam (with Cascading Cleanup)
app.delete('/api/exams/:examId', authenticateToken, isAdmin, async (req, res) => {
    const { examId } = req.params;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute('DELETE FROM alerts WHERE exam_id = ?', [examId]);
        await connection.execute('DELETE FROM behavior_logs WHERE exam_id = ?', [examId]);
        await connection.execute('DELETE FROM student_answers WHERE exam_id = ?', [examId]);
        await connection.execute('DELETE FROM result WHERE exam_id = ?', [examId]);
        await connection.execute('DELETE FROM question WHERE exam_id = ?', [examId]);
        const [result] = await connection.execute('DELETE FROM exam WHERE exam_id = ?', [examId]);

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(404).send('Exam not found');
        }

        await connection.commit();
        res.send('Exam deleted successfully');
    } catch (err) {
        await connection.rollback();
        res.status(500).send('Deletion failed: ' + err.message);
    } finally {
        connection.release();
    }
});

// --- QUESTION MANAGEMENT ---
app.get('/api/questions/:examId', authenticateToken, async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM question WHERE exam_id = ?', [req.params.examId]);
        res.json(rows);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/api/questions', authenticateToken, isAdmin, async (req, res) => {
    const { exam_id, question_text, optionA, optionB, optionC, optionD, correct_option, marks } = req.body;
    try {
        await pool.execute('INSERT INTO question (exam_id, question_text, optionA, optionB, optionC, optionD, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 
            [exam_id, question_text, optionA, optionB, optionC, optionD, correct_option, marks || 1]);
        res.status(201).json({ message: 'Question added' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.delete('/api/questions/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        await pool.execute('DELETE FROM question WHERE question_id = ?', [req.params.id]);
        res.json({ message: 'Question deleted' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// --- RESULTS & EVALUATION ---
app.get('/api/results', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT r.*, COALESCE(s.name, 'Unknown') as student_name, COALESCE(e.exam_name, 'Deleted') as exam_name 
            FROM result r 
            LEFT JOIN student s ON r.student_id = s.student_id 
            LEFT JOIN exam e ON r.exam_id = e.exam_id
            ORDER BY r.result_id DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/api/exam/submit', authenticateToken, async (req, res) => {
    const { examId, answers } = req.body; 
    const userId = req.user.id;
    try {
        const [questions] = await pool.execute('SELECT question_id, correct_option, marks FROM question WHERE exam_id = ?', [examId]);
        const totalPossible = questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0) || 100;

        let score = 0;

        for (let q of questions) {
            const userAnswer = answers[q.question_id] || answers[String(q.question_id)];
            await pool.execute('INSERT INTO student_answers (student_id, exam_id, question_id, chosen_option) VALUES (?, ?, ?, ?)',
                [userId, examId, q.question_id, userAnswer || null]);
            if (userAnswer && String(userAnswer).toUpperCase() === String(q.correct_option).toUpperCase()) {
                score += q.marks;
            }
        }

        const percentage = totalPossible > 0 ? (score / totalPossible) * 100 : 0;
        await pool.execute('INSERT INTO result (student_id, exam_id, score, percentage, status) VALUES (?, ?, ?, ?, ?)', 
            [userId, examId, score, percentage, 'Completed']);
        
        res.json({ score, percentage, message: 'Exam submitted successfully' });
    } catch (err) {
        res.status(500).send('Evaluation failure: ' + err.message);
    }
});

// Review Answers endpoint
app.get('/api/exam/review/:examId', authenticateToken, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT q.*, sa.chosen_option 
            FROM question q
            LEFT JOIN student_answers sa ON q.question_id = sa.question_id AND sa.student_id = ?
            WHERE q.exam_id = ?
        `, [req.user.id, req.params.examId]);
        res.json(rows);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// Get Student's specific result summary for review
app.get('/api/results/my/:examId', authenticateToken, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT r.*, e.exam_name, 
            COALESCE((SELECT SUM(marks) FROM question WHERE exam_id = e.exam_id), e.total_marks) as total_marks
            FROM result r
            JOIN exam e ON r.exam_id = e.exam_id
            WHERE r.student_id = ? AND r.exam_id = ?
            LIMIT 1
        `, [req.user.id, req.params.examId]);
        
        if (rows.length === 0) return res.status(404).send('Result not found');
        res.json(rows[0]);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// --- ADMIN ALERTS & REAL-TIME ---
app.get('/api/admin/alerts', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT a.*, s.name as student_name, e.exam_name 
            FROM alerts a 
            LEFT JOIN student s ON a.student_id = s.student_id 
            LEFT JOIN exam e ON a.exam_id = e.exam_id 
            ORDER BY a.created_at DESC LIMIT 50
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/api/ai/behavior-log', authenticateToken, async (req, res) => {
    const { examId, eventType, confidence, details } = req.body;
    try {
        await pool.execute('INSERT INTO behavior_logs (student_id, exam_id, event_type, confidence_score, details) VALUES (?, ?, ?, ?, ?)', 
            [req.user.id, examId, eventType, confidence, details]);
        res.json({ message: 'Log saved' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/api/proxy/analyze', authenticateToken, async (req, res) => {
    try {
        const response = await axios.post('http://127.0.0.1:8000/analyze', req.body, { timeout: 3000 });
        res.json(response.data);
    } catch (err) {
        console.error('AI Proxy Error:', err.message);
        res.status(502).json({ error: 'AI Service unreachable' });
    }
});

app.post('/api/ai/alert', authenticateToken, async (req, res) => {
    const { examId, alertType, snapshot } = req.body;
    try {
        const [result] = await pool.execute('INSERT INTO alerts (student_id, exam_id, alert_type, snapshot_url) VALUES (?, ?, ?, ?)', 
            [req.user.id, examId, alertType, snapshot]);
        
        // PERSIST DISQUALIFICATION
        if (alertType === 'DISQUALIFIED') {
            await pool.execute('INSERT INTO result (student_id, exam_id, score, percentage, status) VALUES (?, ?, 0, 0, ?)', 
                [req.user.id, examId, 'Disqualified']);
        }

        const alertData = { id: result.insertId, studentId: req.user.id, examId, alertType, snapshot, timestamp: new Date() };
        io.to('admin_room').emit('new_alert', alertData);
        res.json({ message: 'Alert pushed' });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

const warningCounts = {}; // Track warnings per student

app.post('/api/admin/action', authenticateToken, isAdmin, async (req, res) => {
    let { studentId, action, details, examId } = req.body;
    try {
        if (action === 'IGNORE') {
            await pool.execute('UPDATE alerts SET status = ? WHERE student_id = ? AND status = ?', ['resolved', studentId, 'pending']);
            return res.json({ message: 'Alerts ignored and resolved' });
        }

        if (action === 'WARNING') {
            warningCounts[studentId] = (warningCounts[studentId] || 0) + 1;
            if (warningCounts[studentId] >= 3) {
                action = 'DISQUALIFY';
                details = 'Automatic Disqualification: 3 Warnings Exceeded.';
            } else {
                details += ` (Warning ${warningCounts[studentId]}/3)`;
            }
        }

        // Broadcast to student
        io.to(`student_${studentId}`).emit('admin_command', { action, details });
        
        // PERSIST DISQUALIFICATION IF ACTION IS DISQUALIFY
        if (action === 'DISQUALIFY') {
            if (examId) {
                await pool.execute('INSERT INTO result (student_id, exam_id, score, percentage, status) VALUES (?, ?, 0, 0, ?)', 
                    [studentId, examId, 'Disqualified']);
            }
        }

        // Mark all 'pending' alerts for this student as 'resolved'
        await pool.execute('UPDATE alerts SET status = ? WHERE student_id = ? AND status = ?', ['resolved', studentId, 'pending']);
        
        res.json({ message: `Action ${action} sent and alerts resolved` });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

io.on('connection', (socket) => {
    socket.on('join_room', (data) => {
        const { userId, role } = data;
        if (role === 'admin') socket.join('admin_room');
        else socket.join(`student_${userId}`);
    });

    socket.on('proctor_signal', (data) => {
        if (data.type !== 'HEARTBEAT') {
            console.log(`[PROCTOR_SIGNAL] for student ${data.userId}: ${data.type}`);
        }
        io.to('admin_room').emit('proctor_signal', data);
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log('--- AI PROCTOR SERVER v2.5 STABLE READY ---');
    console.log(`Listening on port ${PORT}`);
});
