# Tests
`pip install pytest` then run `pytest tests` from the repo root. Tests use a temporary SQLite file and demo mode.
- `test_api_endpoints.py`: workflow (import, score, allocate, promise, pay, confirm) and access control.
- `test_deploy_safety.py`: health, config, demo reset guard, quiet hours, token checks.
