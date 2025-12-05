#!/bin/bash

# Setup script for Local Arbitrum Node
# Usage: ./setup_node.sh <ALCHEMY_API_KEY>

if [ -z "$1" ]; then
    echo "❌ Error: Please provide your Alchemy API Key (for L1 Sync)."
    echo "Usage: ./setup_node.sh <YOUR_ALCHEMY_KEY>"
    exit 1
fi

ALCHEMY_KEY=$1

echo "🏗️  Setting up Arbitrum One Node..."

# Create directory
mkdir -p arbitrum-node
cd arbitrum-node

# Create .env
echo "ALCHEMY_KEY=$ALCHEMY_KEY" > .env

# Check for Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker not found. Please install Docker Desktop first."
    exit 1
fi

echo "🚀 Starting Node (This will download ~600GB over time)..."
echo "   Data will be stored in: $(pwd)/arbitrum-data"
echo "   RPC URL: http://localhost:8547"

# Start Docker
# docker-compose up -d

echo "✅ Configuration Ready!"
echo "   To start: cd arbitrum-node && docker-compose up -d"
