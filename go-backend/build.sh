#!/bin/bash

# GoSync Compilation Helper Script
# Compiles Wails React frontend and Go source code into clean native binaries.

set -e

# ANSI Color Codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}===============================================${NC}"
echo -e "${BLUE}       GOSYNC COMPILATION BOOTSTRAPPER         ${NC}"
echo -e "${BLUE}===============================================${NC}"

# Check dependencies
echo -e "${YELLOW}[1/4] Checking compiler requirements...${NC}"

if ! command -v go &> /dev/null; then
    echo -e "${RED}Error: Go core runtime is not installed. Visit https://go.dev/dl/${NC}"
    exit 1
fi

if ! command -v wails &> /dev/null; then
    echo -e "${YELLOW}Wails CLI not found. Installing now...${NC}"
    go install github.com/wailsapp/wails/v2/cmd/wails@latest
fi

if ! command -v npm &> /dev/null; then
    echo -e "${RED}Error: Node/NPM dependencies are required to bundle the React frontend.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ All compilation systems validated.${NC}"

# Setup frontend source assets
echo -e "${YELLOW}[2/4] Triggering React app bundle compilation...${NC}"
cd ../
npm install
npm run build
cd go-backend/

echo -e "${GREEN}✓ React assets bundled inside /frontend/dist successfully.${NC}"

# Core Wails Compilation
echo -e "${YELLOW}[3/4] Starting GoSync desktop compilation...${NC}"

echo "Select target operating system:"
echo "1) Local OS Compilation (Default)"
echo "2) Windows (.exe Build)"
echo "3) Linux (AppImage & deb Build)"
echo "4) macOS (.app Build)"
read -p "Enter choice (1-4): " OS_CHOICE

case $OS_CHOICE in
    2)
        echo -e "${BLUE}Compiling for Windows x64...${NC}"
        wails build -platform windows/amd64 -clean
        echo -e "${GREEN}✓ Successfully generated /build/bin/GoSync_Desktop.exe${NC}"
        ;;
    3)
        echo -e "${BLUE}Compiling for Linuxamd64...${NC}"
        wails build -platform linux/amd64 -clean
        echo -e "${GREEN}✓ Successfully generated /build/bin/GoSync_Desktop${NC}"
        ;;
    4)
        echo -e "${BLUE}Compiling for macOS Universal...${NC}"
        wails build -platform darwin/universal -clean
        echo -e "${GREEN}✓ Successfully generated /build/bin/GoSync.app${NC}"
        ;;
    *)
        echo -e "${BLUE}Bundling for localized target...${NC}"
        wails build -clean
        echo -e "${GREEN}✓ Desktop binary successfully compiled inside /build/bin/${NC}"
        ;;
esac

echo -e "${GREEN}===============================================${NC}"
echo -e "${GREEN}   COMPILATION COMPLETED SUCCESSFUL - GOSYNC  ${NC}"
echo -e "${GREEN}===============================================${NC}"
