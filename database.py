import sqlite3
import datetime

DB_PATH = 'data.db'

def get_db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS sent_emails (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            batch_id TEXT,
            target_email TEXT,
            subject TEXT,
            status TEXT,
            error_message TEXT,
            sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

def insert_email(batch_id, target_email, subject, status='Bekliyor'):
    conn = get_db()
    c = conn.cursor()
    c.execute('''
        INSERT INTO sent_emails (batch_id, target_email, subject, status, error_message)
        VALUES (?, ?, ?, ?, ?)
    ''', (batch_id, target_email, subject, status, ''))
    email_id = c.lastrowid
    conn.commit()
    conn.close()
    return email_id

def update_email_status(email_id, status, error_message=''):
    conn = get_db()
    c = conn.cursor()
    c.execute('''
        UPDATE sent_emails
        SET status = ?, error_message = ?
        WHERE id = ?
    ''', (status, error_message, email_id))
    conn.commit()
    conn.close()

def get_all_emails():
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM sent_emails ORDER BY id DESC LIMIT 500')
    rows = c.fetchall()
    conn.close()
    return [dict(r) for r in rows]
