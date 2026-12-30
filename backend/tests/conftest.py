"""Test safety: the test suite must NEVER talk to a real database taken from your .env / environment.
Tests that need a database (tests/test_db.py) pass their own throw-away URL explicitly."""
import os

os.environ["DATABASE_URL"] = ""      # overrides any value in .env (environment variables win over .env files)