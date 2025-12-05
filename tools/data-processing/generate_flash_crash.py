import json
import random
from datetime import datetime, timedelta

INPUT_FILE = "data/market_history_long.json"
OUTPUT_FILE = "data/market_history_crash.json"

def generate_crash():
    try:
        with open(INPUT_FILE, "r") as f:
            data = json.load(f)
    except FileNotFoundError:
        print(f"❌ Input file {INPUT_FILE} not found.")
        return

    print(f"📉 Generating Flash Crash from {len(data)} records...")

    # We'll take the last 1000 records as the base
    # And inject a crash at record 800
    
    base_data = data[-1000:]
    crash_start_idx = 800
    crash_duration = 10 # 10 hours to bottom
    crash_depth = 0.90 # 90% drop
    
    # Get price at start of crash
    start_price = base_data[crash_start_idx]['eth_price']
    target_price = start_price * (1 - crash_depth)
    
    print(f"   Crash Start: ${start_price:.2f} -> Target: ${target_price:.2f}")
    
    modified_data = []
    
    for i, record in enumerate(base_data):
        new_record = record.copy()
        
        if i >= crash_start_idx and i < crash_start_idx + crash_duration:
            # In the crash zone
            progress = (i - crash_start_idx) / crash_duration
            # Linear drop? Or exponential? Let's do exponential panic.
            # price = start * (1 - depth * progress^2) ? No, panic accelerates.
            # Let's do simple linear for now.
            current_drop = crash_depth * progress
            new_price = start_price * (1 - current_drop)
            
            new_record['eth_price'] = new_price
            new_record['price'] = new_price # Ensure compatibility
            new_record['market_summary']['eth_price'] = new_price
            
            # Update BTC too? Assume BTC crashes 30%
            btc_start = record['btc_price']
            new_btc = btc_start * (1 - (0.30 * progress))
            new_record['btc_price'] = new_btc
            new_record['market_summary']['btc_price'] = new_btc
            
            # Recalculate Ratio
            new_record['eth_btc_ratio'] = new_price / new_btc
            
            # Trend is definitely BEAR
            new_record['trend'] = "BEAR"
            
        elif i >= crash_start_idx + crash_duration:
            # Post crash (L-shape recovery)
            # Stay at bottom +/- noise
            noise = random.uniform(-0.02, 0.02)
            new_price = target_price * (1 + noise)
            
            new_record['eth_price'] = new_price
            new_record['price'] = new_price
            new_record['market_summary']['eth_price'] = new_price
            
            btc_target = record['btc_price'] * 0.70 # Assuming it stayed down
            new_btc = btc_target * (1 + noise)
            new_record['btc_price'] = new_btc
            new_record['market_summary']['btc_price'] = new_btc
            
            new_record['eth_btc_ratio'] = new_price / new_btc
            new_record['trend'] = "BEAR"

        modified_data.append(new_record)

    with open(OUTPUT_FILE, "w") as f:
        json.dump(modified_data, f, indent=2)

    print(f"✅ Saved synthetic crash data to {OUTPUT_FILE}")

if __name__ == "__main__":
    generate_crash()
