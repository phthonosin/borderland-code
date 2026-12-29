"""Vulnerable user-lookup module for S6 (Patch the Hole).

This is the file teams download and patch. The only bug is in get_user():
it builds the SQL query with an f-string, so user input is treated as SQL.
Fix it with a parameterized query, keeping the same return shape.
"""
import sqlite3


def get_user(conn: sqlite3.Connection, username: str):
    query = f"SELECT id, username, role FROM users WHERE username = '{username}'"
    return conn.execute(query).fetchone()
