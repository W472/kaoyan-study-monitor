"""
    @Author:WuDaoRen
    @Time:2026/9/21
    @Desc
"""
# db.py
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "kaoyan.db"


def get_conn():
    """获取数据库连接，返回的行可以像字典一样用列名访问"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """初始化数据库，执行 models.py 里的建表语句"""
    from models import SCHEMA
    with get_conn() as conn:
        conn.executescript(SCHEMA)