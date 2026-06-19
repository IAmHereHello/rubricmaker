CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS class_students (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rubrics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  grading_method TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_results (
  id TEXT PRIMARY KEY,
  rubric_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  class_name TEXT,
  score REAL,
  status TEXT,
  data_json TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Query hot-spots: results by rubric/student, students by class.
-- SQLite does NOT auto-index FK columns, so these are explicit.
CREATE INDEX IF NOT EXISTS idx_student_results_rubric_id   ON student_results(rubric_id);
CREATE INDEX IF NOT EXISTS idx_student_results_student_name ON student_results(student_name);
CREATE INDEX IF NOT EXISTS idx_class_students_class_id      ON class_students(class_id);
