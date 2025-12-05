#!/bin/bash

# Continuous Live Trading with State Persistence
# Runs the trading bot continuously with automatic restarts and state recovery

echo "🚀 Starting Continuous Live Trading Bot..."
echo "⚡ Press Ctrl+C to stop"
echo ""

# Trap Ctrl+C to clean exit
trap 'echo ""; echo "🛑 Stopping trading bot..."; exit 0' INT

# Counter for tracking runs
RUN_COUNT=0

while true; do
    RUN_COUNT=$((RUN_COUNT + 1))
    echo "════════════════════════════════════════════════════"
    echo "📈 Trading Run #$RUN_COUNT started at $(date '+%Y-%m-%d %H:%M:%S')"
    echo "════════════════════════════════════════════════════"
    echo ""
    
    # Run the trading bot
    # Will automatically load previous state and continue from where it left off
    npm run trade:testnet  # Uses src/cli/testnet_trader.mjs
    
    EXIT_CODE=$?
    
    if [ $EXIT_CODE -eq 0 ]; then
        echo ""
        echo "✅ Trading bot completed normally"
    else
        echo ""
        echo "⚠️  Trading bot exited with code $EXIT_CODE"
    fi
    
    echo ""
    echo "💾 Portfolio state saved - will resume on next run"
    echo "⏸️  Waiting 10 seconds before restart..."
    echo ""
    
    sleep 10
done
