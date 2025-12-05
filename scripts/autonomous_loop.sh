#!/bin/bash

# Autonomous Optimization Loop
# 1. Trade (Gather Data)
# 2. Train (Parallel Genetic Algorithm)
# 3. Execute (Trade with Optimized Config)

while true; do
    echo "=================================================="
    echo "🔄 Starting Autonomous Optimization Loop at $(date)"
    echo "=================================================="

    # 1. Gather Data (Run Bot for 30s)
    echo "1️⃣  Gathering Market Data (30s)..."
    timeout 30s npm run trade:testnet || true
    
    # 2. Train & Optimize
    echo "2️⃣  Training (Parallel Genetic Algorithm)..."
    node scripts/train_parallel.mjs
    
    # 3. Execute (Run Bot with New Config)
    echo "3️⃣  Executing with Optimized Strategy..."
    # Run for 1 hour before re-optimizing? Or just run indefinitely until stopped?
    # For the loop, let's run for 5 minutes then re-optimize.
    timeout 300s npm run trade:testnet || true
    
    echo "=================================================="
    echo "✅ Cycle Complete. Re-optimizing..."
    echo "=================================================="
    
    sleep 60
done
