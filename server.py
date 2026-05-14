"""
GitLab Kanban Server - 单文件后端
基于 FastAPI + SQLite，集成 GitLab API
"""

import os
import sqlite3
import requests
from datetime import datetime
from contextlib import contextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

# ============ 配置 ============
GITLAB_URL = os.environ.get("GITLAB_URL", "https://gitlab.com")
GITLAB_TOKEN = os.environ.get("GITLAB_TOKEN", "")
DATABASE = os.environ.get("DATABASE", "kanban.db")

app = FastAPI(title="GitLab Kanban")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============ 数据库 ============

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn

def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            gitlab_project_id INTEGER UNIQUE NOT NULL,
            name TEXT NOT NULL,
            web_url TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS cards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'plan',
            commit_hash TEXT,
            commit_url TEXT,
            commit_message TEXT,
            author TEXT,
            committed_at TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (project_id) REFERENCES projects(id)
        );
    """)
    conn.commit()
    conn.close()

init_db()

# ============ Pydantic Models ============

class GitLabConfig(BaseModel):
    gitlab_url: str
    gitlab_token: str

class ProjectInit(BaseModel):
    gitlab_project_id: int

class PlanCard(BaseModel):
    project_id: int
    title: str
    description: Optional[str] = ""

class CompleteCard(BaseModel):
    commit_url: str
    commit_hash: str

# ============ GitLab API 工具函数 ============

def gitlab_headers():
    return {"PRIVATE-TOKEN": GITLAB_TOKEN}

def fetch_gitlab_project(project_id: int):
    url = f"{GITLAB_URL}/api/v4/projects/{project_id}"
    resp = requests.get(url, headers=gitlab_headers(), timeout=10)
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail="无法获取GitLab项目信息")
    return resp.json()

def fetch_gitlab_commits(project_id: int, per_page: int = 100, page: int = 1):
    url = f"{GITLAB_URL}/api/v4/projects/{project_id}/repository/commits"
    params = {"per_page": per_page, "page": page}
    resp = requests.get(url, headers=gitlab_headers(), params=params, timeout=10)
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail="无法获取GitLab commits")
    return resp.json()

# ============ API 路由 ============

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.post("/api/config")
def update_config(config: GitLabConfig):
    """更新 GitLab 配置（运行时）"""
    global GITLAB_URL, GITLAB_TOKEN
    GITLAB_URL = config.gitlab_url.rstrip("/")
    GITLAB_TOKEN = config.gitlab_token
    return {"status": "ok", "gitlab_url": GITLAB_URL}

@app.get("/api/config")
def get_config():
    """获取当前配置状态"""
    return {
        "gitlab_url": GITLAB_URL,
        "has_token": bool(GITLAB_TOKEN),
    }

@app.post("/api/projects/init")
def init_project(data: ProjectInit):
    """初始化项目：从 GitLab 拉取项目信息和 commits"""
    # 获取项目信息
    project_info = fetch_gitlab_project(data.gitlab_project_id)

    conn = get_db()
    try:
        # 插入或更新项目
        conn.execute("""
            INSERT INTO projects (gitlab_project_id, name, web_url)
            VALUES (?, ?, ?)
            ON CONFLICT(gitlab_project_id) DO UPDATE SET
                name = excluded.name,
                web_url = excluded.web_url
        """, (data.gitlab_project_id, project_info["name"], project_info["web_url"]))
        conn.commit()

        # 获取本地项目ID
        row = conn.execute(
            "SELECT id FROM projects WHERE gitlab_project_id = ?",
            (data.gitlab_project_id,)
        ).fetchone()
        local_project_id = row["id"]

        # 拉取 commits 并生成 done 卡片
        commits = fetch_gitlab_commits(data.gitlab_project_id)
        new_count = 0
        for commit in commits:
            # 检查是否已存在
            existing = conn.execute(
                "SELECT id FROM cards WHERE commit_hash = ? AND project_id = ?",
                (commit["id"], local_project_id)
            ).fetchone()
            if existing:
                continue

            commit_url = f"{GITLAB_URL}/{project_info['path_with_namespace']}/-/commit/{commit['id']}"
            conn.execute("""
                INSERT INTO cards (project_id, title, description, status, commit_hash, commit_url, commit_message, author, committed_at)
                VALUES (?, ?, ?, 'done', ?, ?, ?, ?, ?)
            """, (
                local_project_id,
                commit["title"],
                commit.get("message", ""),
                commit["id"],
                commit_url,
                commit["message"],
                commit["author_name"],
                commit["committed_date"],
            ))
            new_count += 1

        conn.commit()
        return {"status": "ok", "project_id": local_project_id, "new_commits": new_count}
    finally:
        conn.close()

@app.get("/api/projects")
def list_projects():
    """列出所有已初始化的项目"""
    conn = get_db()
    rows = conn.execute("SELECT * FROM projects ORDER BY created_at DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.get("/api/projects/{project_id}/cards")
def get_cards(project_id: int):
    """获取项目的所有卡片，按状态分组"""
    conn = get_db()
    cards = conn.execute(
        "SELECT * FROM cards WHERE project_id = ? ORDER BY created_at DESC",
        (project_id,)
    ).fetchall()
    conn.close()

    result = {"plan": [], "done": []}
    for card in cards:
        card_dict = dict(card)
        result[card_dict["status"]].append(card_dict)
    return result

@app.post("/api/cards/plan")
def create_plan_card(data: PlanCard):
    """创建一个 Plan 卡片"""
    conn = get_db()
    cursor = conn.execute("""
        INSERT INTO cards (project_id, title, description, status)
        VALUES (?, ?, ?, 'plan')
    """, (data.project_id, data.title, data.description))
    conn.commit()
    card_id = cursor.lastrowid
    card = conn.execute("SELECT * FROM cards WHERE id = ?", (card_id,)).fetchone()
    conn.close()
    return dict(card)

@app.put("/api/cards/{card_id}/complete")
def complete_card(card_id: int, data: CompleteCard):
    """将 Plan 卡片标记为完成（填入 commit 信息）"""
    conn = get_db()
    card = conn.execute("SELECT * FROM cards WHERE id = ?", (card_id,)).fetchone()
    if not card:
        conn.close()
        raise HTTPException(status_code=404, detail="卡片不存在")
    if card["status"] != "plan":
        conn.close()
        raise HTTPException(status_code=400, detail="只有 plan 状态的卡片可以标记完成")

    conn.execute("""
        UPDATE cards SET
            status = 'done',
            commit_url = ?,
            commit_hash = ?,
            updated_at = datetime('now')
        WHERE id = ?
    """, (data.commit_url, data.commit_hash, card_id))
    conn.commit()
    updated = conn.execute("SELECT * FROM cards WHERE id = ?", (card_id,)).fetchone()
    conn.close()
    return dict(updated)

@app.delete("/api/cards/{card_id}")
def delete_card(card_id: int):
    """删除卡片"""
    conn = get_db()
    card = conn.execute("SELECT * FROM cards WHERE id = ?", (card_id,)).fetchone()
    if not card:
        conn.close()
        raise HTTPException(status_code=404, detail="卡片不存在")
    conn.execute("DELETE FROM cards WHERE id = ?", (card_id,))
    conn.commit()
    conn.close()
    return {"status": "ok"}

@app.post("/api/projects/{project_id}/sync")
def sync_project(project_id: int):
    """同步项目的最新 commits"""
    conn = get_db()
    project = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    if not project:
        conn.close()
        raise HTTPException(status_code=404, detail="项目不存在")

    gitlab_project_id = project["gitlab_project_id"]
    project_info = fetch_gitlab_project(gitlab_project_id)
    commits = fetch_gitlab_commits(gitlab_project_id)

    new_count = 0
    for commit in commits:
        existing = conn.execute(
            "SELECT id FROM cards WHERE commit_hash = ? AND project_id = ?",
            (commit["id"], project_id)
        ).fetchone()
        if existing:
            continue

        commit_url = f"{GITLAB_URL}/{project_info['path_with_namespace']}/-/commit/{commit['id']}"
        conn.execute("""
            INSERT INTO cards (project_id, title, description, status, commit_hash, commit_url, commit_message, author, committed_at)
            VALUES (?, ?, ?, 'done', ?, ?, ?, ?, ?)
        """, (
            project_id,
            commit["title"],
            commit.get("message", ""),
            commit["id"],
            commit_url,
            commit["message"],
            commit["author_name"],
            commit["committed_date"],
        ))
        new_count += 1

    conn.commit()
    conn.close()
    return {"status": "ok", "new_commits": new_count}

# ============ 启动 ============

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("BACKEND_PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
