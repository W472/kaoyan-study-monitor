"""
    @Author:WuDaoRen
    @Time:2026/9/21
    @Desc: 考研四科合一自律监督软件（英语+数学+408+政治）
"""
from flask import Flask, render_template, request, jsonify
from db import init_db, get_conn
import json
from datetime import date, timedelta

app = Flask(__name__)

SUBJECTS = ['英语', '数学', '408', '政治']
SUBJECT_MAP = {
    '单词': '英语', '阅读': '英语', '写作': '英语', '翻译': '英语',
    '高数': '数学', '线代': '数学', '概率': '数学',
    '数据结构': '408', '计组': '408', 'OS': '408', '计网': '408',
    '马原': '政治', '毛中特': '政治', '史纲': '政治', '思修': '政治', '时政': '政治',
}
PROGRESS_SUBJECTS = {
    "英语": ["单词", "阅读", "写作", "翻译"],
    "数学": ["高数", "线代", "概率"],
    "408": ["数据结构", "计组", "OS", "计网"],
    "政治": ["马原", "毛中特", "史纲", "思修"],
}
REVIEW_FIELDS = ("review_1", "review_2", "review_4", "review_7", "review_15")


def today_str():
    return date.today().isoformat()


def row_to_dict(row):
    d = dict(row)
    if "metrics" in d and isinstance(d["metrics"], str):
        try:
            d["metrics"] = json.loads(d["metrics"])
        except Exception:
            pass
    return d


def _query(conn, sql, params=()):
    return conn.execute(sql, params).fetchall()


def _add_credit(conn, delta, reason):
    conn.execute("INSERT INTO credit_log (delta, reason) VALUES (?,?)", (delta, reason))


def _credit_level(score):
    if score >= 200: return "学霸"
    if score >= 100: return "自律"
    if score >= 0: return "松懈"
    return "摆烂"


def _require_json(*keys):
    data = request.get_json() or {}
    for k in keys:
        if k not in data:
            return None
    return data


# ==================== 页面 ====================
@app.route("/")
def index():
    return render_template("index.html")


# ==================== 考试倒计时 ====================
@app.route("/api/exam", methods=["GET", "POST"])
def exam_config():
    if request.method == "GET":
        with get_conn() as conn:
            row = conn.execute("SELECT exam_date FROM exam_config ORDER BY id DESC LIMIT 1").fetchone()
        return jsonify({"exam_date": row["exam_date"] if row else "2026-12-19"})
    data = _require_json("exam_date")
    if not data:
        return jsonify({"error": "缺少 exam_date"}), 400
    with get_conn() as conn:
        conn.execute("DELETE FROM exam_config")
        conn.execute("INSERT INTO exam_config (exam_date) VALUES (?)", (data["exam_date"],))
    return jsonify({"ok": True})


# ==================== 阶段规划 ====================
@app.route("/api/phases", methods=["GET"])
def list_phases():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM phases" + (" WHERE subject=?" if sub else "") + " ORDER BY start_date"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/phases", methods=["POST"])
def add_phase():
    data = _require_json("name")
    if not data:
        return jsonify({"error": "缺少 name"}), 400
    with get_conn() as conn:
        conn.execute("INSERT INTO phases (name, subject, start_date, end_date) VALUES (?,?,?,?)",
                     (data["name"], data.get("subject", "数学"), data.get("start_date"), data.get("end_date")))
    return jsonify({"ok": True})


@app.route("/api/phases/<int:pid>", methods=["PATCH"])
def toggle_phase(pid):
    with get_conn() as conn:
        conn.execute("UPDATE phases SET done = 1 - done WHERE id = ?", (pid,))
    return jsonify({"ok": True})


@app.route("/api/phases/<int:pid>", methods=["DELETE"])
def delete_phase(pid):
    with get_conn() as conn:
        conn.execute("DELETE FROM phases WHERE id = ?", (pid,))
    return jsonify({"ok": True})


# ==================== 每日任务 ====================
@app.route("/api/tasks", methods=["GET"])
def list_tasks():
    sub = request.args.get("subject", "")
    show_all = request.args.get("all", "")
    with get_conn() as conn:
        if sub and not show_all:
            rows = _query(conn,
                "SELECT * FROM tasks WHERE subject_group=? AND (done=0 OR created_at LIKE ?) ORDER BY priority DESC, done ASC, created_at DESC",
                (sub, f"{today_str()}%"))
        elif sub:
            rows = _query(conn, "SELECT * FROM tasks WHERE subject_group=? ORDER BY priority DESC, done ASC, created_at DESC", (sub,))
        else:
            rows = _query(conn, "SELECT * FROM tasks ORDER BY priority DESC, done ASC, created_at DESC")
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/tasks", methods=["POST"])
def add_task():
    data = _require_json("title")
    if not data:
        return jsonify({"error": "缺少 title"}), 400
    subject = data.get("subject", "数学")
    group = SUBJECT_MAP.get(subject, subject)
    metrics = json.dumps(data.get("metrics", {}), ensure_ascii=False)
    with get_conn() as conn:
        conn.execute("INSERT INTO tasks (title,subject,subject_group,task_type,metrics,priority) VALUES (?,?,?,?,?,?)",
                     (data["title"], subject, group, data.get("task_type", "lecture"), metrics, data.get("priority", 0)))
    return jsonify({"ok": True})


@app.route("/api/tasks/<int:tid>", methods=["PATCH"])
def update_task(tid):
    data = request.get_json() or {}
    with get_conn() as conn:
        if "done" in data:
            conn.execute("UPDATE tasks SET done = ? WHERE id = ?", (1 if data["done"] else 0, tid))
            _add_credit(conn, 5 if data["done"] else -2, "完成任务" if data["done"] else "取消完成")
        if "metrics" in data:
            conn.execute("UPDATE tasks SET metrics = ? WHERE id = ?", (json.dumps(data["metrics"], ensure_ascii=False), tid))
    return jsonify({"ok": True})


@app.route("/api/tasks/<int:tid>", methods=["DELETE"])
def delete_task(tid):
    with get_conn() as conn:
        conn.execute("DELETE FROM tasks WHERE id = ?", (tid,))
    return jsonify({"ok": True})


@app.route("/api/tasks/copy-yesterday", methods=["POST"])
def copy_yesterday():
    data = request.get_json() or {}
    sub = data.get("subject", "")
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    with get_conn() as conn:
        if sub:
            conn.execute(
                "INSERT INTO tasks (title,subject,subject_group,task_type,metrics,priority) "
                "SELECT title,subject,subject_group,task_type,metrics,priority FROM tasks WHERE created_at LIKE ? AND subject_group=?",
                (f"{yesterday}%", sub))
        else:
            conn.execute(
                "INSERT INTO tasks (title,subject,subject_group,task_type,metrics,priority) "
                "SELECT title,subject,subject_group,task_type,metrics,priority FROM tasks WHERE created_at LIKE ?",
                (f"{yesterday}%",))
    return jsonify({"ok": True})


# ==================== 专注计时 ====================
@app.route("/api/focus", methods=["GET"])
def list_focus():
    t = today_str()
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        if sub:
            row = conn.execute(
                "SELECT COALESCE(SUM(duration),0) as mins, "
                "SUM(CASE WHEN interrupted=1 THEN 1 ELSE 0 END) as ints, "
                "COALESCE(SUM(penalty),0) as pen "
                "FROM focus_sessions WHERE created_at LIKE ? AND subject=?",
                (f"{t}%", sub)).fetchone()
        else:
            row = conn.execute(
                "SELECT COALESCE(SUM(duration),0) as mins, "
                "SUM(CASE WHEN interrupted=1 THEN 1 ELSE 0 END) as ints, "
                "COALESCE(SUM(penalty),0) as pen "
                "FROM focus_sessions WHERE created_at LIKE ?",
                (f"{t}%",)).fetchone()
    return jsonify({
        "today_minutes": row["mins"],
        "today_interrupted": row["ints"],
        "today_penalty": row["pen"],
    })


@app.route("/api/focus", methods=["POST"])
def add_focus():
    data = request.get_json() or {}
    interrupted = 1 if data.get("interrupted") else 0
    penalty = data.get("penalty", 10 if interrupted else 0)
    with get_conn() as conn:
        conn.execute("INSERT INTO focus_sessions (subject,round_num,duration,category,interrupted,penalty) VALUES (?,?,?,?,?,?)",
                     (data.get("subject", "数学"), data.get("round_num", 1), data.get("duration", 50),
                      data.get("category", "practice"), interrupted, penalty))
        _add_credit(conn, -10 if interrupted else 3, "专注中断" if interrupted else "完成专注")
    return jsonify({"ok": True})


# ==================== 每日复盘（分科） ====================
@app.route("/api/reflection", methods=["GET"])
def get_reflection():
    t = today_str()
    sub = request.args.get("subject", "数学")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM daily_reflections WHERE date=? AND subject=?", (t, sub)).fetchone()
    if row:
        return jsonify(row_to_dict(row))
    return jsonify({"date": t, "subject": sub, "completion_pct": 0, "reason": "", "adjustment": "", "wrong_count": 0, "note": ""})


@app.route("/api/reflection", methods=["POST"])
def save_reflection():
    data = request.get_json() or {}
    t = data.get("date") or today_str()
    sub = data.get("subject", "数学")
    pct = data.get("completion_pct", 0)
    reason = data.get("reason", "")
    adj = data.get("adjustment", "")
    wc = data.get("wrong_count", 0)
    note = data.get("note", "")
    with get_conn() as conn:
        existing = conn.execute("SELECT id FROM daily_reflections WHERE date=? AND subject=?", (t, sub)).fetchone()
        if existing:
            conn.execute("UPDATE daily_reflections SET completion_pct=?,reason=?,adjustment=?,wrong_count=?,note=? WHERE date=? AND subject=?",
                         (pct, reason, adj, wc, note, t, sub))
        else:
            conn.execute("INSERT INTO daily_reflections (date,subject,completion_pct,reason,adjustment,wrong_count,note) VALUES (?,?,?,?,?,?,?)",
                         (t, sub, pct, reason, adj, wc, note))
        delta = 10 if pct >= 80 else (-10 if pct < 50 else 0)
        if delta != 0:
            _add_credit(conn, delta, f"{sub}完成率{pct}%")
    return jsonify({"ok": True})


@app.route("/api/reflections/history", methods=["GET"])
def reflection_history():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM daily_reflections" + (" WHERE subject=?" if sub else "") + " ORDER BY date DESC LIMIT 30"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


# ==================== 错题本（分科） ====================
@app.route("/api/wrong", methods=["GET"])
def list_wrong():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM wrong_questions" + (" WHERE subject=?" if sub else "") + " ORDER BY created_at DESC"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/wrong", methods=["POST"])
def add_wrong():
    data = request.get_json() or {}
    with get_conn() as conn:
        conn.execute("INSERT INTO wrong_questions (subject,source,chapter,q_type,error_type,tags,note,redo_date) VALUES (?,?,?,?,?,?,?,?)",
                     (data.get("subject", "数学"), data.get("source", ""), data.get("chapter", ""), data.get("q_type", "大题"),
                      data.get("error_type", "计算失误"), data.get("tags", ""), data.get("note", ""), data.get("redo_date", "")))
        _add_credit(conn, -3, "新增错题")
    return jsonify({"ok": True})


@app.route("/api/wrong/<int:wid>", methods=["PATCH"])
def update_wrong(wid):
    data = request.get_json() or {}
    with get_conn() as conn:
        if data.get("mastered"):
            conn.execute("UPDATE wrong_questions SET mastered=1 WHERE id=?", (wid,))
            _add_credit(conn, 5, "攻克错题")
        if data.get("redo"):
            conn.execute("UPDATE wrong_questions SET redo_count=redo_count+1 WHERE id=?", (wid,))
    return jsonify({"ok": True})


@app.route("/api/wrong/<int:wid>", methods=["DELETE"])
def delete_wrong(wid):
    with get_conn() as conn:
        conn.execute("DELETE FROM wrong_questions WHERE id=?", (wid,))
    return jsonify({"ok": True})


# ==================== 刷题日志 ====================
@app.route("/api/problems", methods=["GET"])
def list_problems():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM problem_logs" + (" WHERE subject=?" if sub else "") + " ORDER BY created_at DESC LIMIT 50"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/problems", methods=["POST"])
def add_problem():
    data = request.get_json() or {}
    with get_conn() as conn:
        conn.execute("INSERT INTO problem_logs (subject,source,chapter,q_type,total,correct,wrong,blank) VALUES (?,?,?,?,?,?,?,?)",
                     (data.get("subject", "数学"), data.get("source", ""), data.get("chapter", ""), data.get("q_type", "大题"),
                      data.get("total", 0), data.get("correct", 0), data.get("wrong", 0), data.get("blank", 0)))
        _add_credit(conn, 2, "刷题记录")
    return jsonify({"ok": True})


# ==================== 模考（分科） ====================
@app.route("/api/mocks", methods=["GET"])
def list_mocks():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM mock_exams" + (" WHERE subject=?" if sub else "") + " ORDER BY created_at DESC"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/mocks", methods=["POST"])
def add_mock():
    data = request.get_json() or {}
    total = data.get("choice_score", 0) + data.get("fill_score", 0) + data.get("big_score", 0)
    with get_conn() as conn:
        conn.execute("INSERT INTO mock_exams (subject,name,choice_score,fill_score,big_score,total_score,note) VALUES (?,?,?,?,?,?,?)",
                     (data.get("subject", "数学"), data.get("name", ""), data.get("choice_score", 0), data.get("fill_score", 0),
                      data.get("big_score", 0), total, data.get("note", "")))
    return jsonify({"ok": True})


@app.route("/api/mocks/<int:mid>", methods=["DELETE"])
def delete_mock(mid):
    with get_conn() as conn:
        conn.execute("DELETE FROM mock_exams WHERE id=?", (mid,))
    return jsonify({"ok": True})


# ==================== 章节进度 ====================
@app.route("/api/progress", methods=["GET"])
def list_progress():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM chapter_progress" + (" WHERE subject=?" if sub else "") + " ORDER BY subject,chapter"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/progress", methods=["POST"])
def add_progress():
    data = _require_json("subject", "chapter")
    if not data:
        return jsonify({"error": "缺少 subject/chapter"}), 400
    done = 1 if data.get("done") else 0
    done_date = today_str() if done else None
    with get_conn() as conn:
        existing = conn.execute("SELECT id FROM chapter_progress WHERE subject=? AND chapter=?", (data["subject"], data["chapter"])).fetchone()
        if existing:
            conn.execute("UPDATE chapter_progress SET done=?,done_date=? WHERE id=?", (done, done_date, existing["id"]))
        else:
            conn.execute("INSERT INTO chapter_progress (subject,chapter,done,done_date) VALUES (?,?,?,?)",
                         (data["subject"], data["chapter"], done, done_date))
    return jsonify({"ok": True})


# ==================== 思维导图 ====================
@app.route("/api/mindmaps", methods=["GET"])
def list_mindmaps():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM mind_maps" + (" WHERE subject=?" if sub else "") + " ORDER BY created_at DESC"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/mindmaps", methods=["POST"])
def add_mindmap():
    data = request.get_json() or {}
    with get_conn() as conn:
        conn.execute("INSERT INTO mind_maps (subject,chapter,content,note) VALUES (?,?,?,?)",
                     (data.get("subject", "数据结构"), data.get("chapter", ""), data.get("content", ""), data.get("note", "")))
        _add_credit(conn, 3, "提交思维导图")
    return jsonify({"ok": True})


@app.route("/api/mindmaps/<int:mid>", methods=["DELETE"])
def delete_mindmap(mid):
    with get_conn() as conn:
        conn.execute("DELETE FROM mind_maps WHERE id=?", (mid,))
    return jsonify({"ok": True})


# ==================== 艾宾浩斯背诵 ====================
@app.route("/api/recitations", methods=["GET"])
def list_recitations():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT * FROM recitations" + (" WHERE subject=?" if sub else "") + " ORDER BY created_at DESC"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/recitations", methods=["POST"])
def add_recitation():
    data = request.get_json() or {}
    with get_conn() as conn:
        conn.execute("INSERT INTO recitations (subject,topic,content) VALUES (?,?,?)",
                     (data.get("subject", "计算机网络"), data.get("topic", ""), data.get("content", "")))
        _add_credit(conn, 2, "新增背诵项")
    return jsonify({"ok": True})


@app.route("/api/recitations/<int:rid>", methods=["PATCH"])
def update_recitation(rid):
    data = request.get_json() or {}
    field = data.get("field")
    if field not in REVIEW_FIELDS:
        return jsonify({"error": "无效字段"}), 400
    with get_conn() as conn:
        conn.execute(f"UPDATE recitations SET {field}=1 WHERE id=?", (rid,))
        _add_credit(conn, 1, "完成背诵复习")
    return jsonify({"ok": True})


@app.route("/api/recitations/<int:rid>", methods=["DELETE"])
def delete_recitation(rid):
    with get_conn() as conn:
        conn.execute("DELETE FROM recitations WHERE id=?", (rid,))
    return jsonify({"ok": True})


# ==================== 英语单词词汇 ====================
@app.route("/api/vocab", methods=["GET"])
def list_vocab():
    cat = request.args.get("category", "")
    with get_conn() as conn:
        sql = "SELECT * FROM vocab_words" + (" WHERE category=?" if cat else "") + " ORDER BY created_at DESC"
        rows = _query(conn, sql, (cat,) if cat else ())
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/vocab", methods=["POST"])
def add_vocab():
    data = _require_json("word", "meaning")
    if not data:
        return jsonify({"error": "缺少 word/meaning"}), 400
    with get_conn() as conn:
        conn.execute("INSERT INTO vocab_words (category,word,meaning,example) VALUES (?,?,?,?)",
                     (data.get("category", "核心词"), data["word"], data["meaning"], data.get("example", "")))
        _add_credit(conn, 2, "新增单词")
    return jsonify({"ok": True})


@app.route("/api/vocab/<int:vid>", methods=["PATCH"])
def update_vocab(vid):
    data = request.get_json() or {}
    field = data.get("field")
    with get_conn() as conn:
        if field in REVIEW_FIELDS:
            conn.execute(f"UPDATE vocab_words SET {field}=1 WHERE id=?", (vid,))
            _add_credit(conn, 1, "完成单词复习")
        if data.get("mastered"):
            conn.execute("UPDATE vocab_words SET mastered=1 WHERE id=?", (vid,))
            _add_credit(conn, 5, "掌握单词")
    return jsonify({"ok": True})


@app.route("/api/vocab/<int:vid>", methods=["DELETE"])
def delete_vocab(vid):
    with get_conn() as conn:
        conn.execute("DELETE FROM vocab_words WHERE id=?", (vid,))
    return jsonify({"ok": True})


# ==================== 英语写作 & 翻译输出 ====================
@app.route("/api/writing", methods=["GET"])
def list_writing():
    with get_conn() as conn:
        rows = _query(conn, "SELECT * FROM writing_records ORDER BY created_at DESC LIMIT 50")
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/writing", methods=["POST"])
def add_writing():
    data = _require_json("topic")
    if not data:
        return jsonify({"error": "缺少 topic"}), 400
    with get_conn() as conn:
        conn.execute("INSERT INTO writing_records (w_type,topic,content,word_count,note) VALUES (?,?,?,?,?)",
                     (data.get("w_type", "大作文"), data["topic"], data.get("content", ""),
                      data.get("word_count", 0), data.get("note", "")))
        _add_credit(conn, 5, "提交写作/翻译")
    return jsonify({"ok": True})


@app.route("/api/writing/<int:wid>", methods=["DELETE"])
def delete_writing(wid):
    with get_conn() as conn:
        conn.execute("DELETE FROM writing_records WHERE id=?", (wid,))
    return jsonify({"ok": True})


# ==================== 信用分 ====================
@app.route("/api/credit", methods=["GET"])
def get_credit():
    with get_conn() as conn:
        total = conn.execute("SELECT COALESCE(SUM(delta),0) as s FROM credit_log").fetchone()["s"]
        logs = _query(conn, "SELECT * FROM credit_log ORDER BY created_at DESC LIMIT 20")
    return jsonify({"score": total, "level": _credit_level(total), "logs": [row_to_dict(r) for r in logs]})


# ==================== 数据看板 ====================
@app.route("/api/dashboard", methods=["GET"])
def dashboard():
    t = today_str()
    with get_conn() as conn:
        task_total = conn.execute("SELECT COUNT(*) as c FROM tasks WHERE created_at LIKE ? OR (done=0 AND subject_group IS NOT NULL)", (f"{t}%",)).fetchone()["c"]
        task_done = conn.execute("SELECT COUNT(*) as c FROM tasks WHERE created_at LIKE ? AND done=1", (f"{t}%",)).fetchone()["c"]
        focus_rows = _query(conn,
            "SELECT subject, COALESCE(SUM(duration),0) as s FROM focus_sessions WHERE created_at LIKE ? GROUP BY subject",
            (f"{t}%",))
        focus_map = {r["subject"]: r["s"] for r in focus_rows}
        focus_eng = focus_map.get("英语", 0)
        focus_math = focus_map.get("数学", 0)
        focus_408 = focus_map.get("408", 0)
        focus_pol = focus_map.get("政治", 0)
        focus_total = focus_eng + focus_math + focus_408 + focus_pol
        wrong_today = conn.execute("SELECT COUNT(*) as c FROM wrong_questions WHERE created_at LIKE ?", (f"{t}%",)).fetchone()["c"]
        wrong_total = conn.execute("SELECT COUNT(*) as c FROM wrong_questions").fetchone()["c"]
        mastered_wrong = conn.execute("SELECT COUNT(*) as c FROM wrong_questions WHERE mastered=1").fetchone()["c"]
        credit = conn.execute("SELECT COALESCE(SUM(delta),0) as s FROM credit_log").fetchone()["s"]
        mock_count = conn.execute("SELECT COUNT(*) as c FROM mock_exams").fetchone()["c"]
        recite_done = conn.execute("SELECT COUNT(*) as c FROM recitations WHERE review_4=1").fetchone()["c"]
    return jsonify({
        "task_total": task_total, "task_done": task_done,
        "focus_eng": focus_eng, "focus_math": focus_math, "focus_408": focus_408, "focus_pol": focus_pol,
        "focus_total": focus_total,
        "wrong_today": wrong_today, "wrong_total": wrong_total, "mastered_wrong": mastered_wrong,
        "mock_count": mock_count, "recite_done": recite_done,
        "credit": credit, "credit_level": _credit_level(credit),
    })


# ==================== 数据统计 ====================
@app.route("/api/stats/focus-trend", methods=["GET"])
def focus_trend():
    days = [(date.today() - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
    with get_conn() as conn:
        rows = _query(conn,
            "SELECT DATE(created_at) as d, subject, COALESCE(SUM(duration),0) as s "
            "FROM focus_sessions WHERE DATE(created_at) >= ? GROUP BY d, subject",
            (days[0],))
    data_map = {}
    for r in rows:
        key = r["d"]
        if key not in data_map:
            data_map[key] = {"date": key, "英语": 0, "数学": 0, "408": 0, "政治": 0}
        data_map[key][r["subject"]] = r["s"]
    empty = {"英语": 0, "数学": 0, "408": 0, "政治": 0}
    return jsonify([{"date": d, **empty} if d not in data_map else data_map[d] for d in days])


@app.route("/api/stats/wrong-distribution", methods=["GET"])
def wrong_distribution():
    sub = request.args.get("subject", "")
    with get_conn() as conn:
        sql = "SELECT error_type, COUNT(*) as cnt FROM wrong_questions" + (" WHERE subject=?" if sub else "") + " GROUP BY error_type ORDER BY cnt DESC"
        rows = _query(conn, sql, (sub,) if sub else ())
    return jsonify([{"type": r["error_type"], "count": r["cnt"]} for r in rows])


@app.route("/api/stats/overall-progress", methods=["GET"])
def overall_progress():
    with get_conn() as conn:
        rows = _query(conn,
            "SELECT subject, COUNT(*) as total, SUM(CASE WHEN done=1 THEN 1 ELSE 0 END) as done_cnt "
            "FROM chapter_progress GROUP BY subject")
    sub_map = {r["subject"]: {"total": r["total"], "done": r["done_cnt"]} for r in rows}
    result = {}
    for subj, subs in PROGRESS_SUBJECTS.items():
        total = sum(sub_map.get(s, {}).get("total", 0) for s in subs)
        done = sum(sub_map.get(s, {}).get("done", 0) for s in subs)
        result[subj] = {"total": total, "done": done, "pct": round(done / total * 100) if total > 0 else 0}
    return jsonify(result)


# ==================== 启动 ====================
if __name__ == "__main__":
    import webbrowser
    import threading
    init_db()
    with get_conn() as conn:
        cols = [r["name"] for r in conn.execute("PRAGMA table_info(focus_sessions)").fetchall()]
        if "subject" not in cols:
            conn.execute("ALTER TABLE focus_sessions ADD COLUMN subject TEXT DEFAULT '数学'")
    threading.Timer(1.5, lambda: webbrowser.open("http://127.0.0.1:5000")).start()
    app.run(debug=True, port=5000)