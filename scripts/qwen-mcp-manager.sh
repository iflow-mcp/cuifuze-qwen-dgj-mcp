#!/bin/bash
# scripts/qwen-mcp-manager.sh

# This script is used to launch the Qwen MCP Manager on Unix-like systems.
# It assumes that Node.js is installed and available in the PATH.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODE_PATH=$(which node)

if [ -z "$NODE_PATH" ]; then
  echo "Error: Node.js not found. Please install Node.js."
  exit 1
fi

exec "$NODE_PATH" "$SCRIPT_DIR/../dist/index.js" "$@"