#!/usr/bin/env bash
set -e

CYAN='\033[0;36m'
GREEN='\033[0;32m'
NC='\033[0m'

echo -e "${CYAN}Installing dependencies…${NC}"
npm install --silent

echo -e "${GREEN}Starting LocalPlayer…${NC}"
node server.js
