#!/bin/bash

# Safe Resource Monitor - Auto-throttles if system is overloaded
# Prevents crashes while maximizing performance

MONITOR_INTERVAL=30  # Check every 30 seconds
MAX_LOAD=22          # Max load average (out of 24 cores, leave 2 for system)
MAX_MEM_PERCENT=85   # Max memory usage percentage
THROTTLE_FILE="/tmp/antigravity_throttle"

echo "🛡️  Safe Resource Monitor Started"
echo "   Max Load: $MAX_LOAD (of 24 cores)"
echo "   Max Memory: ${MAX_MEM_PERCENT}%"
echo "   Check interval: ${MONITOR_INTERVAL}s"
echo ""

# Remove throttle file on start
rm -f "$THROTTLE_FILE"

while true; do
    # Get current load (1-minute average)
    CURRENT_LOAD=$(uptime | awk -F'load average:' '{print $2}' | awk -F',' '{print $1}' | xargs printf "%.0f")
    
    # Get current memory usage percentage
    CURRENT_MEM=$(free | awk '/Mem:/ {printf "%.0f", $3/$2 * 100}')
    
    # Get process count
    PROC_COUNT=$(ps aux | grep -E '(node|python)' | grep -v grep | wc -l)
    
    # Check if we need to throttle
    SHOULD_THROTTLE=false
    THROTTLE_REASON=""
    
    if [ "$CURRENT_LOAD" -gt "$MAX_LOAD" ]; then
        SHOULD_THROTTLE=true
        THROTTLE_REASON="High load: $CURRENT_LOAD (max: $MAX_LOAD)"
    fi
    
    if [ "$CURRENT_MEM" -gt "$MAX_MEM_PERCENT" ]; then
        SHOULD_THROTTLE=true
        THROTTLE_REASON="${THROTTLE_REASON} High memory: ${CURRENT_MEM}% (max: ${MAX_MEM_PERCENT}%)"
    fi
    
    # Create or remove throttle file
    if [ "$SHOULD_THROTTLE" = true ]; then
        if [ ! -f "$THROTTLE_FILE" ]; then
            echo "⚠️  $(date '+%H:%M:%S') THROTTLING: $THROTTLE_REASON"
            echo "$(date '+%s')" > "$THROTTLE_FILE"
        fi
    else
        if [ -f "$THROTTLE_FILE" ]; then
            echo "✅ $(date '+%H:%M:%S') THROTTLE RELEASED - Resources normal"
            rm -f "$THROTTLE_FILE"
        fi
    fi
    
    # Log status every 5 minutes (10 checks)
    if [ $(($(date +%s) % 300)) -lt $MONITOR_INTERVAL ]; then
        echo "📊 $(date '+%H:%M:%S') Load: $CURRENT_LOAD | Mem: ${CURRENT_MEM}% | Processes: $PROC_COUNT"
    fi
    
    sleep $MONITOR_INTERVAL
done
