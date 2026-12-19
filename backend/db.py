"""Lightweight SQLite storage for SongketLens scan history and user feedback."""
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(__file__).parent / "songketlens.db"


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.execute(
                """
            CREATE TABLE IF NOT EXISTS scans (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                status TEXT NOT NULL,
                predicted_motif_id TEXT,
                predicted_motif_name TEXT,
                confidence REAL NOT NULL,
                raw_similarity REAL NOT NULL,
                mode TEXT NOT NULL,
                corrected_motif_id TEXT,
                feedback_note TEXT
            )
            """
        )


def save_scan(
        *,
    status: str,
    predicted_motif_id: str | None,
    predicted_motif_name: str | None,
    confidence: float,
    raw_similarity: float,
    mode: str,
) -> int:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        cur = conn.execute(
                """
            INSERT INTO scans (
                    created_at, status, predicted_motif_id, predicted_motif_name,
                confidence, raw_similarity, mode
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (now, status, predicted_motif_id, predicted_motif_name, confidence, raw_similarity, mode),
        )
        return int(cur.lastrowid)


def list_scans(limit: int = 20) -> list[dict]:
    limit = max(1, min(limit, 100))
    with _connect() as conn:
        rows = conn.execute(
                "SELECT * FROM scans ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


def save_feedback(scan_id: int, corrected_motif_id: str | None, note: str | None) -> dict | None:
    with _connect() as conn:
        cur = conn.execute(
                """
            UPDATE scans
            SET corrected_motif_id = ?, feedback_note = ?
            WHERE id = ?
            """,
            (corrected_motif_id, note, scan_id),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM scans WHERE id = ?", (scan_id,)).fetchone()
        return dict(row) if row else None
