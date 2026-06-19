const express = require('express');
const cors = require('cors');
const db = require('./database');
const logger = require('./logger');

const NOT_FOUND = 'NOT_FOUND';
const VALIDATION = 'VALIDATION';
const INTERNAL = 'INTERNAL';

const app = express();
app.use(cors());
app.use(express.json());

// Request logging — logs one line per request on finish
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
});

// --- Classes API ---
app.get('/api/classes', (req, res, next) => {
    try {
        const classes = db.prepare('SELECT * FROM classes ORDER BY created_at DESC').all();
        res.json(classes);
    } catch (error) {
        next(error);
    }
});

app.post('/api/classes', (req, res, next) => {
    const { id, name } = req.body;
    try {
        const stmt = db.prepare('INSERT INTO classes (id, name) VALUES (?, ?)');
        stmt.run(id, name);
        res.status(201).json({ id, name });
    } catch (error) {
        next(error);
    }
});

app.delete('/api/classes/:id', (req, res, next) => {
    const { id } = req.params;
    try {
        const stmt = db.prepare('DELETE FROM classes WHERE id = ?');
        stmt.run(id);
        res.json({ success: true });
    } catch (error) {
        next(error);
    }
});

// --- Students API ---
app.get('/api/classes/:classId/students', (req, res, next) => {
    const { classId } = req.params;
    try {
        const students = db.prepare('SELECT * FROM class_students WHERE class_id = ? ORDER BY name ASC').all(classId);
        res.json(students);
    } catch (error) {
        next(error);
    }
});

app.post('/api/students', (req, res, next) => {
    const { id, class_id, name } = req.body;
    try {
        const stmt = db.prepare('INSERT INTO class_students (id, class_id, name) VALUES (?, ?, ?)');
        stmt.run(id, class_id, name);
        res.status(201).json({ id, class_id, name });
    } catch (error) {
        next(error);
    }
});

app.delete('/api/students/:id', (req, res, next) => {
    const { id } = req.params;
    try {
        const stmt = db.prepare('DELETE FROM class_students WHERE id = ?');
        stmt.run(id);
        res.json({ success: true });
    } catch (error) {
        next(error);
    }
});

// --- Rubrics API ---
app.get('/api/rubrics', (req, res, next) => {
    try {
        const rubrics = db.prepare('SELECT id, title, grading_method, data_json, created_at, updated_at FROM rubrics ORDER BY updated_at DESC').all();
        const parsed = rubrics.map(r => ({
            ...r,
            data: JSON.parse(r.data_json)
        }));
        res.json(parsed);
    } catch (error) {
        next(error);
    }
});

app.get('/api/rubrics/:id', (req, res, next) => {
    const { id } = req.params;
    try {
        const r = db.prepare('SELECT id, title, grading_method, data_json, created_at, updated_at FROM rubrics WHERE id = ?').get(id);
        if (!r) {
            const e = new Error('Rubric not found');
            e.status = 404;
            e.code = NOT_FOUND;
            return next(e);
        }
        res.json({
            ...r,
            data: JSON.parse(r.data_json)
        });
    } catch (error) {
        next(error);
    }
});

app.post('/api/rubrics', (req, res, next) => {
    const { id, title, grading_method, data } = req.body;
    const data_json = JSON.stringify(data);
    try {
        const stmt = db.prepare(`
      INSERT INTO rubrics (id, title, grading_method, data_json, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        title=excluded.title,
        grading_method=excluded.grading_method,
        data_json=excluded.data_json,
        updated_at=CURRENT_TIMESTAMP
    `);
        stmt.run(id, title, grading_method, data_json);
        res.status(200).json({ id, title, grading_method, data });
    } catch (error) {
        next(error);
    }
});

app.delete('/api/rubrics/:id', (req, res, next) => {
    const { id } = req.params;
    try {
        const stmt = db.prepare('DELETE FROM rubrics WHERE id = ?');
        stmt.run(id);
        res.json({ success: true });
    } catch (error) {
        next(error);
    }
});

// --- Results API ---
app.get('/api/results', (req, res, next) => {
    try {
        const results = db.prepare('SELECT * FROM student_results').all();
        const parsed = results.map(r => ({
            ...r,
            data: r.data_json ? JSON.parse(r.data_json) : null
        }));
        res.json(parsed);
    } catch (error) {
        next(error);
    }
});

app.get('/api/results/rubric/:rubricId', (req, res, next) => {
    const { rubricId } = req.params;
    try {
        const results = db.prepare('SELECT * FROM student_results WHERE rubric_id = ?').all(rubricId);
        const parsed = results.map(r => ({
            ...r,
            data: r.data_json ? JSON.parse(r.data_json) : null
        }));
        res.json(parsed);
    } catch (error) {
        next(error);
    }
});

app.get('/api/results/student/:studentName', (req, res, next) => {
    const { studentName } = req.params;
    try {
        const results = db.prepare('SELECT * FROM student_results WHERE student_name = ?').all(studentName);
        const parsed = results.map(r => ({
            ...r,
            data: r.data_json ? JSON.parse(r.data_json) : null
        }));
        res.json(parsed);
    } catch (error) {
        next(error);
    }
});

app.post('/api/results', (req, res, next) => {
    const { id, rubric_id, student_name, class_name, score, status, data } = req.body;
    const data_json = data ? JSON.stringify(data) : null;
    try {
        const stmt = db.prepare(`
      INSERT INTO student_results (id, rubric_id, student_name, class_name, score, status, data_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        rubric_id=excluded.rubric_id,
        student_name=excluded.student_name,
        class_name=excluded.class_name,
        score=excluded.score,
        status=excluded.status,
        data_json=excluded.data_json,
        updated_at=CURRENT_TIMESTAMP
    `);
        stmt.run(id, rubric_id, student_name, class_name, score, status, data_json);
        res.status(200).json({ id, rubric_id, student_name, class_name, score, status, data });
    } catch (error) {
        next(error);
    }
});

const KNOWN_CODES = new Set([NOT_FOUND, VALIDATION, INTERNAL]);

// Central error handler — must be registered after all routes
app.use((err, req, res, next) => {
    logger.error(`${err.stack || err.message} — ${req.method} ${req.originalUrl}`);

    const code = KNOWN_CODES.has(err.code) ? err.code : INTERNAL;
    const status = err.status || (code === NOT_FOUND ? 404 : code === VALIDATION ? 400 : 500);

    res.status(status).json({ code, message: err.message });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    logger.info(`Local backend server running on port ${PORT}`);
});
