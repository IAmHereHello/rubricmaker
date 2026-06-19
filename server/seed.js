'use strict';
const db = require('./database');

const RESET = process.argv.includes('--reset');
const NOW = new Date().toISOString();

// ─── Class & students ────────────────────────────────────────────────────────

const CLASS_ID = 'seed-class-3a';
const CLASS_NAME = 'Klas 3A';

const STUDENTS = [
  { id: 'seed-st-001', name: 'Femke de Vries' },
  { id: 'seed-st-002', name: 'Jasper van den Berg' },
  { id: 'seed-st-003', name: 'Nina Smit' },
  { id: 'seed-st-004', name: 'Lars Bakker' },
  { id: 'seed-st-005', name: 'Sanne Janssen' },
  { id: 'seed-st-006', name: 'Daan Willems' },
  { id: 'seed-st-007', name: 'Emma Meijer' },
  { id: 'seed-st-008', name: 'Tijs Visser' },
];

// ─── Rubric 1: Standard assignment (Essay Aardrijkskunde) ────────────────────

const RUBRIC_ESSAY_ID = 'seed-rubric-essay';

const ESSAY_COLUMNS = [
  { id: 'col-ea-1', name: 'Onvoldoende', points: 0 },
  { id: 'col-ea-2', name: 'Voldoende',   points: 5 },
  { id: 'col-ea-3', name: 'Goed',        points: 8 },
  { id: 'col-ea-4', name: 'Uitstekend',  points: 10 },
];

const ESSAY_ROWS = [
  { id: 'row-ea-1', name: 'Inhoud' },
  { id: 'row-ea-2', name: 'Structuur' },
  { id: 'row-ea-3', name: 'Taalgebruik' },
  { id: 'row-ea-4', name: 'Bronvermelding' },
];

const ESSAY_THRESHOLDS = [
  { min: 0,  max: 19, status: 'development', label: 'Onvoldoende' },
  { min: 20, max: 31, status: 'mastered',    label: 'Voldoende' },
  { min: 32, max: null, status: 'expert',    label: 'Uitstekend' },
];

const essayRubric = {
  id: RUBRIC_ESSAY_ID,
  name: 'Essay Aardrijkskunde',
  type: 'assignment',
  gradingMethod: 'points',
  scoringMode: 'discrete',
  columns: ESSAY_COLUMNS,
  rows: ESSAY_ROWS,
  criteria: [],
  thresholds: ESSAY_THRESHOLDS,
  totalPossiblePoints: 40,
  gradedStudents: [],
  createdAt: NOW,
  updatedAt: NOW,
};

// selections: { rowId: columnId }
// score = sum of selected column points
const essayResults = [
  // name,          Inhoud,     Structuur,  Taalgebruik, Bronnen,    total, status
  ['Femke de Vries',  'col-ea-4','col-ea-3','col-ea-3','col-ea-4', 36, 'expert'],
  ['Jasper van den Berg','col-ea-3','col-ea-2','col-ea-3','col-ea-2',26,'mastered'],
  ['Nina Smit',       'col-ea-2','col-ea-3','col-ea-2','col-ea-2', 23, 'mastered'],
  ['Lars Bakker',     'col-ea-1','col-ea-2','col-ea-1','col-ea-2', 10, 'development'],
  ['Sanne Janssen',   'col-ea-4','col-ea-4','col-ea-4','col-ea-3', 38, 'expert'],
  ['Daan Willems',    'col-ea-3','col-ea-1','col-ea-2','col-ea-1', 13, 'development'],
  ['Emma Meijer',     'col-ea-3','col-ea-3','col-ea-2','col-ea-3', 29, 'mastered'],
];

function buildEssayResult(studentName, colInh, colStr, colTaal, colBron, total, status) {
  const selections = {
    'row-ea-1': colInh,
    'row-ea-2': colStr,
    'row-ea-3': colTaal,
    'row-ea-4': colBron,
  };
  const colPts = Object.fromEntries(ESSAY_COLUMNS.map(c => [c.id, c.points]));
  const rowScores = {
    'row-ea-1': colPts[colInh],
    'row-ea-2': colPts[colStr],
    'row-ea-3': colPts[colTaal],
    'row-ea-4': colPts[colBron],
  };
  return {
    id: `seed-res-essay-${studentName.split(' ')[0].toLowerCase()}`,
    studentName,
    className: CLASS_NAME,
    selections,
    rowScores,
    cellFeedback: [],
    generalFeedback: '',
    totalScore: total,
    status,
    statusLabel: ESSAY_THRESHOLDS.find(t => total >= t.min && (t.max === null || total <= t.max))?.label ?? '',
    gradedAt: NOW,
  };
}

// ─── Rubric 2: Exam (Wiskunde Toets H3) ──────────────────────────────────────

const RUBRIC_WISKUNDE_ID = 'seed-rubric-wiskunde';

const WISKUNDE_ROWS = [
  { id: 'row-wk-1', name: 'Opgave 1', maxPoints: 6, calculationPoints: 2 },
  { id: 'row-wk-2', name: 'Opgave 2', maxPoints: 8 },
  { id: 'row-wk-3', name: 'Opgave 3', maxPoints: 5, calculationPoints: 3 },
  { id: 'row-wk-4', name: 'Opgave 4', maxPoints: 9 },
];

const WISKUNDE_THRESHOLDS = [
  { min: 0,  max: 15, status: 'development', label: 'Onvoldoende' },
  { min: 16, max: 25, status: 'mastered',    label: 'Voldoende' },
  { min: 26, max: null, status: 'expert',    label: 'Goed' },
];

const wiskundeRubric = {
  id: RUBRIC_WISKUNDE_ID,
  name: 'Wiskunde Toets H3',
  type: 'exam',
  gradingMethod: 'points',
  scoringMode: 'discrete',
  columns: [],
  rows: WISKUNDE_ROWS,
  criteria: [],
  thresholds: WISKUNDE_THRESHOLDS,
  totalPossiblePoints: 33, // (6+2) + 8 + (5+3) + 9
  gradedStudents: [],
  createdAt: NOW,
  updatedAt: NOW,
};

// [studentName, Q1base, Q1calc, Q2, Q3base, Q3calc, Q4, notMadeRows?]
// totalScore = Q1base + (Q1calc ? 2 : 0) + Q2 + Q3base + (Q3calc ? 3 : 0) + Q4
const wiskundeResultData = [
  ['Femke de Vries',     5, true,  7, 4, true,  8, null],
  ['Jasper van den Berg',4, true,  6, 3, false, 5, null],
  ['Nina Smit',          2, false, 4, 2, false, 4, null],
  ['Lars Bakker',        6, true,  8, 5, true,  9, null],
  ['Sanne Janssen',      3, false, 3, 1, false, 4, null],
  ['Daan Willems',       5, true,  6, 4, true,  6, null],
  // Tijs did not make Q1 and Q3 (notMadeRows)
  ['Tijs Visser',        0, false, 4, 0, false, 3, { 'row-wk-1': true, 'row-wk-3': true }],
];

function buildWiskundeResult(studentName, q1, q1calc, q2, q3, q3calc, q4, notMadeRows) {
  const total = q1 + (q1calc ? 2 : 0) + q2 + q3 + (q3calc ? 3 : 0) + q4;
  const rowScores = {
    'row-wk-1': q1,
    'row-wk-2': q2,
    'row-wk-3': q3,
    'row-wk-4': q4,
  };
  const calculationCorrect = {
    'row-wk-1': q1calc,
    'row-wk-3': q3calc,
  };
  const result = {
    id: `seed-res-wisk-${studentName.split(' ')[0].toLowerCase()}`,
    studentName,
    className: CLASS_NAME,
    selections: {},
    rowScores,
    calculationCorrect,
    cellFeedback: [],
    generalFeedback: '',
    totalScore: total,
    status: WISKUNDE_THRESHOLDS.find(t => total >= t.min && (t.max === null || total <= t.max))?.status ?? 'development',
    statusLabel: WISKUNDE_THRESHOLDS.find(t => total >= t.min && (t.max === null || total <= t.max))?.label ?? '',
    gradedAt: NOW,
  };
  if (notMadeRows) result.notMadeRows = notMadeRows;
  return result;
}

// ─── Rubric 3: Mastery (Spreekvaardigheid) ────────────────────────────────────

const RUBRIC_SPREEK_ID = 'seed-rubric-spreek';

const SPREEK_ROWS = [
  {
    id: 'row-sv-1', name: 'Uitspraak & Intonatie',
    requirements: ['Verstaanbaar uitgesproken', 'Goede intonatie', 'Duidelijk tempo'],
    minRequirements: 2,
  },
  {
    id: 'row-sv-2', name: 'Woordenschat',
    requirements: ['Gevarieerd vocabulaire', 'Weinig grammaticafouten'],
    minRequirements: 1,
  },
  {
    id: 'row-sv-3', name: 'Vloeiendheid',
    requirements: ['Spreekt vloeiend', 'Vermijdt lange pauzes'],
    minRequirements: 2,
  },
  {
    id: 'row-sv-4', name: 'Structuur & Inhoud',
    requirements: ['Duidelijke opbouw', 'Zelfstandig spreken'],
    minRequirements: 2,
  },
];

const SPREEK_THRESHOLDS = [
  { min: 0, max: 1,    status: 'development', label: 'In Ontwikkeling' },
  { min: 2, max: 3,    status: 'mastered',    label: 'Beheerst' },
  { min: 4, max: null, status: 'expert',      label: 'Expert' },
];

const spreekRubric = {
  id: RUBRIC_SPREEK_ID,
  name: 'Spreekvaardigheid',
  type: 'assignment',
  gradingMethod: 'mastery',
  scoringMode: 'discrete',
  columns: [],
  rows: SPREEK_ROWS,
  criteria: [],
  thresholds: SPREEK_THRESHOLDS,
  totalPossiblePoints: 4,
  gradedStudents: [],
  createdAt: NOW,
  updatedAt: NOW,
};

// [studentName, sv1pass, sv1met[], sv2pass, sv2met[], sv3pass, sv3met[], sv4pass, sv4met[]]
const spreekResultData = [
  ['Femke de Vries',
    1, ['Verstaanbaar uitgesproken','Goede intonatie','Duidelijk tempo'],
    1, ['Gevarieerd vocabulaire','Weinig grammaticafouten'],
    1, ['Spreekt vloeiend','Vermijdt lange pauzes'],
    1, ['Duidelijke opbouw','Zelfstandig spreken']],
  ['Jasper van den Berg',
    1, ['Verstaanbaar uitgesproken','Goede intonatie'],
    1, ['Gevarieerd vocabulaire'],
    0, ['Spreekt vloeiend'],   // only 1 met, needs 2
    1, ['Duidelijke opbouw','Zelfstandig spreken']],
  ['Nina Smit',
    0, ['Verstaanbaar uitgesproken'], // only 1 met, needs 2
    1, ['Weinig grammaticafouten'],
    1, ['Spreekt vloeiend','Vermijdt lange pauzes'],
    0, ['Duidelijke opbouw']],        // only 1 met, needs 2
  ['Lars Bakker',
    0, [],
    0, [],
    0, [],
    0, []],
  ['Sanne Janssen',
    1, ['Verstaanbaar uitgesproken','Duidelijk tempo'],
    1, ['Gevarieerd vocabulaire'],
    1, ['Spreekt vloeiend','Vermijdt lange pauzes'],
    0, ['Duidelijke opbouw']],        // only 1 met, needs 2
  ['Emma Meijer',
    1, ['Goede intonatie','Duidelijk tempo'],
    0, ['Weinig grammaticafouten'],   // 1 met, needs 1 → actually passes
    1, ['Spreekt vloeiend','Vermijdt lange pauzes'],
    1, ['Duidelijke opbouw','Zelfstandig spreken']],
];

function buildSpreekResult(studentName, sv1, sv1met, sv2, sv2met, sv3, sv3met, sv4, sv4met) {
  const total = sv1 + sv2 + sv3 + sv4;
  const rowScores = {
    'row-sv-1': sv1,
    'row-sv-2': sv2,
    'row-sv-3': sv3,
    'row-sv-4': sv4,
  };
  const metRequirements = {
    'row-sv-1': sv1met,
    'row-sv-2': sv2met,
    'row-sv-3': sv3met,
    'row-sv-4': sv4met,
  };
  return {
    id: `seed-res-spreek-${studentName.split(' ')[0].toLowerCase()}`,
    studentName,
    className: CLASS_NAME,
    selections: {},
    rowScores,
    metRequirements,
    cellFeedback: [],
    generalFeedback: '',
    totalScore: total,
    status: SPREEK_THRESHOLDS.find(t => total >= t.min && (t.max === null || total <= t.max))?.status ?? 'development',
    statusLabel: SPREEK_THRESHOLDS.find(t => total >= t.min && (t.max === null || total <= t.max))?.label ?? '',
    gradedAt: NOW,
  };
}

// ─── Seed logic ───────────────────────────────────────────────────────────────

function wipe() {
  db.prepare('DELETE FROM student_results').run();
  db.prepare('DELETE FROM rubrics').run();
  db.prepare('DELETE FROM class_students').run();
  db.prepare('DELETE FROM classes').run();
  console.log('[seed] database wiped');
}

function insertClass() {
  db.prepare('INSERT OR IGNORE INTO classes (id, name) VALUES (?, ?)').run(CLASS_ID, CLASS_NAME);
  const insertStudent = db.prepare('INSERT OR IGNORE INTO class_students (id, class_id, name) VALUES (?, ?, ?)');
  for (const s of STUDENTS) insertStudent.run(s.id, CLASS_ID, s.name);
  console.log(`[seed] class "${CLASS_NAME}" + ${STUDENTS.length} students`);
}

function insertRubric(rubric) {
  db.prepare(`
    INSERT OR IGNORE INTO rubrics (id, title, grading_method, data_json)
    VALUES (?, ?, ?, ?)
  `).run(rubric.id, rubric.name, rubric.gradingMethod, JSON.stringify(rubric));
}

function insertResult(rubricId, student) {
  db.prepare(`
    INSERT OR IGNORE INTO student_results (id, rubric_id, student_name, class_name, score, status, data_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    student.id,
    rubricId,
    student.studentName,
    student.className,
    student.totalScore,
    student.status,
    JSON.stringify(student),
  );
}

function seed() {
  const existing = db.prepare('SELECT COUNT(*) as c FROM rubrics').get().c;
  if (existing > 0 && !RESET) {
    console.log(`[seed] ${existing} rubric(s) already exist — skipping. Use --reset to wipe and reseed.`);
    return;
  }

  if (RESET) wipe();

  // Class
  insertClass();

  // Essay rubric + 7 results
  insertRubric(essayRubric);
  for (const row of essayResults) {
    insertResult(RUBRIC_ESSAY_ID, buildEssayResult(...row));
  }
  console.log(`[seed] rubric "${essayRubric.name}" + ${essayResults.length} results`);

  // Wiskunde rubric + 7 results (including Tijs with notMadeRows)
  insertRubric(wiskundeRubric);
  for (const row of wiskundeResultData) {
    insertResult(RUBRIC_WISKUNDE_ID, buildWiskundeResult(...row));
  }
  console.log(`[seed] rubric "${wiskundeRubric.name}" + ${wiskundeResultData.length} results`);

  // Spreekvaardigheid rubric + 6 results
  insertRubric(spreekRubric);
  for (const row of spreekResultData) {
    insertResult(RUBRIC_SPREEK_ID, buildSpreekResult(...row));
  }
  console.log(`[seed] rubric "${spreekRubric.name}" + ${spreekResultData.length} results`);

  const rubricCount   = db.prepare('SELECT COUNT(*) as c FROM rubrics').get().c;
  const resultCount   = db.prepare('SELECT COUNT(*) as c FROM student_results').get().c;
  const studentCount  = db.prepare('SELECT COUNT(*) as c FROM class_students').get().c;
  console.log(`[seed] done — ${rubricCount} rubrics, ${resultCount} results, ${studentCount} students`);
}

seed();
