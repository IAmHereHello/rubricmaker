const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// WAL is crash-safer for the table-swap migration and concurrent reads.
// Set before schema init so the migration benefits from it.
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
const walMode = db.pragma('journal_mode', { simple: true });
console.log(`[db] journal_mode = ${walMode}`);

// Initialize schema (CREATE TABLE IF NOT EXISTS + CREATE INDEX IF NOT EXISTS)
const schemaPath = path.join(__dirname, 'schema.sql');
if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schema);
}

db.pragma('foreign_keys = ON');

// Migration: add ON DELETE CASCADE to student_results.rubric_id.
// SQLite doesn't support ALTER TABLE ADD CONSTRAINT, so we do a table-swap.
// Idempotent: no-op if the FK CASCADE is already present.
function migrateStudentResultsCascade() {
    const fkList = db.pragma('foreign_key_list(student_results)');
    const hasCascade = fkList.some(
        fk => fk.from === 'rubric_id' && fk.on_delete === 'CASCADE'
    );

    if (hasCascade) {
        return;
    }

    // Remove orphaned rows before the swap so the new FK constraint is
    // immediately consistent. Log the count for startup visibility.
    const { changes } = db.prepare(
        'DELETE FROM student_results WHERE rubric_id NOT IN (SELECT id FROM rubrics)'
    ).run();
    console.log(`[db] migration: ${changes} orphaned student_results row(s) cleaned up`);

    // FK enforcement must be OFF during a table-swap; set it outside the
    // transaction because SQLite ignores pragma changes mid-transaction.
    db.pragma('foreign_keys = OFF');

    try {
        const swap = db.transaction(() => {
            db.exec('ALTER TABLE student_results RENAME TO student_results_old');

            db.exec(`
                CREATE TABLE student_results (
                  id           TEXT PRIMARY KEY,
                  rubric_id    TEXT NOT NULL,
                  student_name TEXT NOT NULL,
                  class_name   TEXT,
                  score        REAL,
                  status       TEXT,
                  data_json    TEXT NOT NULL,
                  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (rubric_id) REFERENCES rubrics(id) ON DELETE CASCADE
                )
            `);

            db.exec('INSERT INTO student_results SELECT * FROM student_results_old');
            db.exec('DROP TABLE student_results_old');

            // The old indexes were on student_results_old and are now gone;
            // recreate them on the new table.
            db.exec('CREATE INDEX IF NOT EXISTS idx_student_results_rubric_id    ON student_results(rubric_id)');
            db.exec('CREATE INDEX IF NOT EXISTS idx_student_results_student_name ON student_results(student_name)');
        });

        swap();

        const violations = db.pragma('foreign_key_check(student_results)');
        if (violations.length > 0) {
            console.error('[db] migration WARNING: foreign_key_check found violations:', violations);
        } else {
            console.log('[db] migration: student_results FK cascade added, integrity OK');
        }
    } finally {
        db.pragma('foreign_keys = ON');
    }
}

migrateStudentResultsCascade();

module.exports = db;
