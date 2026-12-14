"""
    @Author:WuDaoRen
    @Time:2026/9/21
    @Desc: 考研四科合一自律监督软件（英语+数学+408+政治）
"""

SCHEMA = """
CREATE TABLE IF NOT EXISTS exam_config (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_date  TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS phases (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    subject    TEXT NOT NULL DEFAULT '数学',
    start_date TEXT,
    end_date   TEXT,
    done       INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tasks (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    title         TEXT NOT NULL,
    subject       TEXT NOT NULL DEFAULT '数学',
    subject_group TEXT NOT NULL DEFAULT '数学',
    task_type     TEXT NOT NULL DEFAULT 'lecture',
    metrics       TEXT NOT NULL DEFAULT '{}',
    priority      INTEGER DEFAULT 0,
    done          INTEGER DEFAULT 0,
    created_at    TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS focus_sessions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    subject     TEXT NOT NULL DEFAULT '数学',
    round_num   INTEGER DEFAULT 1,
    duration    INTEGER DEFAULT 50,
    category    TEXT DEFAULT 'practice',
    interrupted INTEGER DEFAULT 0,
    penalty     INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daily_reflections (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    date           TEXT NOT NULL,
    subject        TEXT NOT NULL DEFAULT '数学',
    completion_pct INTEGER DEFAULT 0,
    reason         TEXT,
    adjustment     TEXT,
    wrong_count    INTEGER DEFAULT 0,
    note           TEXT,
    created_at     TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(date, subject)
);

CREATE TABLE IF NOT EXISTS wrong_questions (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    subject      TEXT NOT NULL DEFAULT '数学',
    source       TEXT,
    chapter      TEXT,
    q_type       TEXT DEFAULT '大题',
    error_type   TEXT DEFAULT '计算失误',
    tags         TEXT DEFAULT '',
    note         TEXT,
    redo_count   INTEGER DEFAULT 0,
    redo_date    TEXT,
    mastered     INTEGER DEFAULT 0,
    created_at   TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mock_exams (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    subject      TEXT NOT NULL DEFAULT '数学',
    name         TEXT,
    choice_score REAL DEFAULT 0,
    fill_score   REAL DEFAULT 0,
    big_score    REAL DEFAULT 0,
    total_score  REAL DEFAULT 0,
    note         TEXT,
    created_at   TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chapter_progress (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    subject    TEXT NOT NULL,
    chapter    TEXT NOT NULL,
    done       INTEGER DEFAULT 0,
    done_date  TEXT,
    UNIQUE(subject, chapter)
);

CREATE TABLE IF NOT EXISTS credit_log (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    delta      INTEGER NOT NULL,
    reason     TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS problem_logs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    subject     TEXT NOT NULL DEFAULT '数学',
    source      TEXT,
    chapter     TEXT,
    q_type      TEXT DEFAULT '大题',
    total       INTEGER DEFAULT 0,
    correct     INTEGER DEFAULT 0,
    wrong       INTEGER DEFAULT 0,
    blank       INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mind_maps (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    subject    TEXT NOT NULL DEFAULT '数据结构',
    chapter    TEXT NOT NULL,
    content    TEXT DEFAULT '',
    note       TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS recitations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    subject     TEXT NOT NULL DEFAULT '计算机网络',
    topic       TEXT NOT NULL,
    content     TEXT DEFAULT '',
    review_1    INTEGER DEFAULT 0,
    review_2    INTEGER DEFAULT 0,
    review_4    INTEGER DEFAULT 0,
    review_7    INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vocab_words (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    category    TEXT NOT NULL DEFAULT '核心词',
    word        TEXT NOT NULL,
    meaning     TEXT DEFAULT '',
    example     TEXT DEFAULT '',
    review_1    INTEGER DEFAULT 0,
    review_2    INTEGER DEFAULT 0,
    review_4    INTEGER DEFAULT 0,
    review_7    INTEGER DEFAULT 0,
    review_15   INTEGER DEFAULT 0,
    mastered    INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS writing_records (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    w_type      TEXT NOT NULL DEFAULT '大作文',
    topic       TEXT NOT NULL,
    content     TEXT DEFAULT '',
    word_count  INTEGER DEFAULT 0,
    note        TEXT DEFAULT '',
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
);
"""