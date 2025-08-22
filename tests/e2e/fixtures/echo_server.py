// tests/e2e/fixtures/echo_server.py
import sys

print("Echo Server started")
for line in sys.stdin:
    print(line.strip())