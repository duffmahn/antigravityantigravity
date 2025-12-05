#!/bin/bash

# Backtest Optimization Loop
# Continuously runs backtests and optimizes strategies

echo "🧠 Starting Backtest Optimization Loop..."
echo "⚡ Press Ctrl+C to stop"
echo ""

trap 'echo ""; echo "🛑 Stopping optimization loop..."; exit 0' INT

CYCLE=0

while true; do
    CYCLE=$((CYCLE + 1))
    echo "═══════════════════════════════════════════════════════"
    echo "🔬 Optimization Cycle #$CYCLE - $(date '+%H:%M:%S')"
    echo "═══════════════════════════════════════════════════════"
    echo ""
    
    # Run backtester (validates strategies)
    echo "1️⃣  Running backtest validation..."
    npm run backtest
    
    if [ $? -eq 0 ]; then
        echo "   ✅ Backtest complete"
    else
        echo "   ⚠️  Backtest had issues - continuing anyway"
    fi
    
    echo ""
    
    # Run parallel training (genetic algorithm optimization)
    echo "2️⃣  Running parallel genetic algorithm training..."
    node src/core/train_parallel.mjs
    
    if [ $? -eq 0 ]; then
        echo "   ✅ Training complete"
    else
        echo "   ⚠️  Training had issues"
    fi
    
    echo ""
    echo "✅ Cycle #$CYCLE complete"
    echo "📊 Strategies optimized and validated"
    echo "⏸️  Waiting 1 hour before next optimization..."
    echo ""
    
    # Wait 1 hour before next cycle
    sleep 3600
done
