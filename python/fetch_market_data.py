import requests
import json
import time
from datetime import datetime, timedelta

# Configuration
API_URL = "https://min-api.cryptocompare.com/data/v2/histohour"
TOTAL_HOURS = 4400 # ~6 months
BATCH_SIZE = 2000
OUTPUT_FILE = "data/market_history_long.json"

def fetch_asset_history_paginated(symbol):
    print(f"🚀 Fetching {TOTAL_HOURS} hours of {symbol} price history...")
    all_data = []
    to_ts = None
    
    while len(all_data) < TOTAL_HOURS:
        limit = min(BATCH_SIZE, TOTAL_HOURS - len(all_data))
        params = {
            "fsym": symbol,
            "tsym": "USD",
            "limit": limit
        }
        if to_ts:
            params["toTs"] = to_ts
            
        try:
            response = requests.get(API_URL, params=params)
            response.raise_for_status()
            data = response.json()
            if data.get("Response") != "Success":
                raise Exception(f"API Error: {data.get('Message')}")
            
            batch = data.get("Data", {}).get("Data", [])
            if not batch:
                break
                
            # CryptoCompare returns oldest first. We want to prepend or just collect and sort later.
            # Actually, if we use toTs, we are going backwards.
            # Wait, toTs is "return data BEFORE this timestamp".
            # So if we start with no toTs, we get the LATEST data.
            # Then we take the oldest timestamp from that batch and use it as toTs for the next batch.
            
            # Batch is sorted by time (oldest -> newest).
            # So batch[0] is the oldest in this batch.
            to_ts = batch[0].get("time")
            
            # We want to accumulate them. Since we go backwards, we should prepend?
            # Or just collect all batches and sort by time at the end.
            all_data.extend(batch)
            
            print(f"   Fetched {len(batch)} points. Total: {len(all_data)}")
            time.sleep(0.2) # Rate limit niceness
            
        except Exception as e:
            print(f"❌ Error fetching {symbol}: {e}")
            break
            
    # Sort by time (Oldest -> Newest) just in case
    all_data.sort(key=lambda x: x['time'])
    
    # Trim to exact needed
    if len(all_data) > TOTAL_HOURS:
        all_data = all_data[-TOTAL_HOURS:]
        
    return all_data

def fetch_history():
    eth_data = fetch_asset_history_paginated("ETH")
    btc_data = fetch_asset_history_paginated("BTC")

    if not eth_data or not btc_data:
        print("❌ Failed to fetch complete data.")
        return

    # Calculate Indicators Manually
    # Sort by time first
    df_eth = sorted(eth_data, key=lambda x: x['time'])
    df_btc = sorted(btc_data, key=lambda x: x['time'])
    
    # Map BTC data
    btc_map = {row['time']: row['close'] for row in df_btc}

    formatted_data = []
    prices = [x['close'] for x in df_eth]
    
    for i in range(len(df_eth)):
        row = df_eth[i]
        timestamp = int(row['time'])
        eth_price = row['close']
        btc_price = btc_map.get(timestamp)
        
        # Calculate MA200
        start_idx = max(0, i - 199)
        window = prices[start_idx : i + 1]
        ma200 = sum(window) / len(window) if window else eth_price
        
        # Determine Trend
        trend = "NEUTRAL"
        if eth_price > ma200 * 1.05: trend = "BULL"
        elif eth_price < ma200 * 0.95: trend = "BEAR"

        if btc_price:
            formatted_data.append({
                "timestamp": datetime.fromtimestamp(timestamp).isoformat(),
                "eth_price": eth_price,
                "btc_price": btc_price,
                "eth_btc_ratio": eth_price / btc_price,
                "ma200": ma200,
                "trend": trend,
                "market_summary": {
                    "eth_price": eth_price,
                    "btc_price": btc_price
                }
            })

    print(f"✅ Fetched and processed {len(formatted_data)} long-term data points.")

    # Save to file
    with open(OUTPUT_FILE, "w") as f:
        json.dump(formatted_data, f, indent=2)

    print(f"💾 Saved to {OUTPUT_FILE}")

if __name__ == "__main__":
    fetch_history()
