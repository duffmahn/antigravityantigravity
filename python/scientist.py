import json
import os
import math
from datetime import datetime

DATA_FILE = os.path.join(os.getcwd(), 'data', 'market_data.json')
OUTPUT_FILE = os.path.join(os.getcwd(), 'data', 'alpha_report.json')

def load_data():
    if not os.path.exists(DATA_FILE):
        print(f"❌ Data Scientist: Input file {DATA_FILE} not found. Run researcher first.")
        exit(1)
    with open(DATA_FILE, 'r') as f:
        return json.load(f)

def analyze_pools(pools):
    alpha_opportunities = []
    
    for pool in pools:
        tvl = pool.get('tvlUsd', 0)
        apy = pool.get('apy', 0)
        chain = pool.get('chain', '')
        project = pool.get('project', '')
        symbol = pool.get('symbol', '')
        
        # Filter 1: Safety Check (TVL > $1M)
        if tvl < 1_000_000:
            continue
            
        # Filter 2: Yield Threshold (APY > 5%)
        if apy < 5:
            continue
            
        # Filter 3: Asset Whitelist (BTC, ETH, USD only)
        # We check if the pool symbol contains at least one of these, 
        # AND doesn't contain obvious "shitcoins" (simplified check).
        # A stricter check would split the symbol by '-' or '/' and check each token.
        
        WHITELIST = [
            'BTC', 'WBTC', 'cbBTC', 'tBTC', 
            'ETH', 'WETH', 'rETH', 'stETH', 'wstETH', 'cbETH',
            'USDC', 'USDT', 'DAI', 'FDUSD', 'USDe', 'sUSDe', 'GHO', 'FRAX', 'LUSD'
        ]
        
        # Check if the pool symbol contains whitelisted assets
        # This is a heuristic. For "WETH-USDC", both are in whitelist.
        # For "WETH-PEPE", PEPE is not.
        # We need to ensure ALL assets in the pair are likely compliant.
        # Since we don't have individual token symbols in this simplified data structure,
        # we'll do a basic string check.
        
        is_compliant = False
        upper_symbol = symbol.upper()
        
        # Count how many whitelisted assets are found in the string
        found_assets = [asset for asset in WHITELIST if asset in upper_symbol]
        
        # Heuristic: If we found assets and the symbol length isn't suspiciously long 
        # (implying other tokens), we accept. 
        # Better approach: If the symbol is "TokenA-TokenB", both must be in whitelist.
        
        parts = upper_symbol.replace('/', '-').split('-')
        # Filter out empty strings if any
        parts = [p for p in parts if p]
        
        if len(parts) > 0:
            # Check if ALL parts are in whitelist (or close enough substrings)
            # This might be too strict if symbols are "vAMM-WETH/USDC".
            # Let's try: At least one part matches, and we exclude known bad keywords if needed.
            # Actually, User asked for ONLY BTC, ETH, USD.
            # So we should be strict.
            
            all_parts_compliant = True
            for part in parts:
                # Check if this part *contains* a whitelisted asset (e.g. "WETH" matches "WETH")
                # But "PEPE" shouldn't match.
                part_ok = any(asset == part for asset in WHITELIST)
                
                # Allow some flexibility for LP prefixes like "vAMM-" but try to be safe.
                # If exact match fails, check if it's a known wrapper?
                # Let's stick to: if the part isn't in whitelist, reject.
                if not part_ok:
                    all_parts_compliant = False
                    break
            
            if all_parts_compliant:
                is_compliant = True
                
        # Fallback: If strict check fails (due to weird formatting), 
        # check if it contains ONLY whitelisted strings + separators.
        # For now, let's just use the strict check on split parts.
        # If the pool is "WETH-USDC", parts are ["WETH", "USDC"] -> Compliant.
        # If "WETH-PEPE", parts ["WETH", "PEPE"] -> Fail.
        
        if not is_compliant:
            continue

        # Filter 4: Volume Check (User requested "look at volume")
        # Ensure pool has meaningful trading activity > $10k/day
        volume_1d = pool.get('volumeUsd1d', 0)
        # Handle None/Null values
        if volume_1d is None: volume_1d = 0
        
        if volume_1d < 10_000:
            continue

        # Filter 5: History Check (User requested "look at history")
        # Ensure pool has existed for at least 30 days (by checking if 30d APY data exists)
        apy_30d = pool.get('apyPct30D')
        if apy_30d is None:
            # Pool might be too new
            continue

        # Metric: Liquidity Provision Score
        # User Directive: "Focus on providing liquidity not swing trading"
        # Formula: Score = Base APY (Fees) * 2 + Reward APY * 0.5 + log10(TVL)
        # Reason: We want organic fee revenue (sustainable), not just farming dumpy tokens.
        apy_base = pool.get('apyBase', 0) or 0
        apy_reward = pool.get('apyReward', 0) or 0
        
        # Boost Stablecoins (Lower Impermanent Loss Risk)
        stability_multiplier = 1.5 if pool.get('stablecoin') else 1.0
        
        score = ((apy_base * 2) + (apy_reward * 0.5)) * math.log10(tvl) * stability_multiplier
        

        # Leverage Detection
        exposure = pool.get('exposure', 'multi') # Default to multi if unknown for safety? No, usually null means standard.
        is_leveraged = (exposure == 'multi')
        
        # Risk Penalty for Leverage
        if is_leveraged:
            score *= 0.8 # 20% penalty for leverage risk
        
        alpha_opportunities.append({
            'chain': chain,
            'project': project,
            'pool': symbol,
            'pool_id': pool.get('poolId'),
            'tvl': tvl,
            'apy': apy,
            'volume_1d': volume_1d,
            'history_30d_apy': apy_30d,
            'score': round(score, 2),
            'type': 'Stable' if pool.get('stablecoin') else 'Volatile',
            'is_leveraged': is_leveraged,
            'exposure_type': exposure
        })
        
    # Sort by Score
    return sorted(alpha_opportunities, key=lambda x: x['score'], reverse=True)

def apply_learning_feedback(opportunities):
    LEARNING_DB_FILE = os.path.join(os.getcwd(), 'data', 'learning_db.json')
    if not os.path.exists(LEARNING_DB_FILE):
        return opportunities
        
    try:
        with open(LEARNING_DB_FILE, 'r') as f:
            db = json.load(f)
    except:
        return opportunities
        
    history = db.get('history', [])
    if not history: return opportunities
    
    print(f"🧠 Data Scientist: Applying lessons from {len(history)} past experiments...")
    
    # Calculate success rates per Project and Chain
    stats = {} # key: "project:chain", value: {passed: 0, total: 0}
    
    for record in history:
        key = f"{record['project']}:{record['chain']}"
        if key not in stats: stats[key] = {'passed': 0, 'total': 0}
        stats[key]['total'] += 1
        if record['passed']:
            stats[key]['passed'] += 1
            
    # Apply multipliers
    for op in opportunities:
        key = f"{op['project']}:{op['chain']}"
        if key in stats:
            s = stats[key]
            if s['total'] > 0:
                rate = s['passed'] / s['total']
                # Multiplier logic:
                # If rate > 50%, boost score.
                # If rate < 50%, penalty.
                # Range: 0.5x to 1.5x
                multiplier = 0.5 + rate 
                
                old_score = op['score']
                op['score'] = round(old_score * multiplier, 2)
                op['learning_note'] = f"Adjusted by {multiplier:.2f}x (Success Rate: {rate:.0%})"
                
    # Re-sort after adjustment
    return sorted(opportunities, key=lambda x: x['score'], reverse=True)

def generate_insights(opportunities):
    top_5 = opportunities[:5]
    insights = []
    
    insights.append(f"Found {len(opportunities)} potential alpha opportunities.")
    
    if top_5:
        best = top_5[0]
        note = best.get('learning_note', '')
        lev_warn = "⚠️ LEVERAGED" if best.get('is_leveraged') else "Spot/LP"
        insights.append(f"🏆 Top Pick: {best['project']} ({best['chain']}) - {best['pool']} yielding {best['apy']}% with ${best['tvl']:,.0f} TVL. [{lev_warn}] {note}")
        
    stable_ops = [o for o in opportunities if o['type'] == 'Stable']
    if stable_ops:
        best_stable = stable_ops[0]
        note = best_stable.get('learning_note', '')
        insights.append(f"🛡️ Best Stablecoin Yield: {best_stable['project']} - {best_stable['pool']} @ {best_stable['apy']}%. {note}")
        
    return insights

def analyze_sentiment(news):
    positive_keywords = ['bull', 'growth', 'record', 'high', 'launch', 'approve', 'etf', 'gain']
    negative_keywords = ['bear', 'crash', 'hack', 'ban', 'sec', 'lawsuit', 'drop', 'risk']
    
    score = 0
    for article in news:
        text = (article.get('title', '') + ' ' + article.get('body', '')).lower()
        score += sum(1 for k in positive_keywords if k in text)
        score -= sum(1 for k in negative_keywords if k in text)
        
    if score > 5: return "Bullish 🟢"
    if score < -5: return "Bearish 🔴"
    return "Neutral ⚪"

def run_analysis():
    print("👩‍🔬 Data Scientist: Analyzing market data...")
    
    data = load_data()
    pools = data.get('pools', [])
    news = data.get('news', [])
    
    opportunities = analyze_pools(pools)
    
    # Apply Learning Feedback
    opportunities = apply_learning_feedback(opportunities)
    
    insights = generate_insights(opportunities)
    
    sentiment = analyze_sentiment(news)
    
    # Meta-Learning: Market Trend Analysis
    # Load History
    HISTORY_FILE = os.path.join(os.getcwd(), 'data', 'market_history.json')
    eth_price = data.get('market_summary', {}).get('eth_price', 0)
    market_trend = "Unknown"
    price_change_24h = 0

    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE, 'r') as f:
                history = json.load(f)
                
            # Find record ~24h ago (assuming 5 min intervals, that's ~288 records)
            # Or just take the oldest if < 24h
            if history:
                oldest = history[0]
                old_price = oldest.get('eth_price', 0)
                if old_price > 0:
                    price_change_24h = ((eth_price - old_price) / old_price) * 100
        except:
            pass

    if eth_price > 0:
        # Trend Logic:
        # 1. Price Crash (> -5% in 24h) -> Downtrend
        # 2. Bearish Sentiment -> Downtrend
        # 3. Else -> Stable/Up
        
        if price_change_24h < -5:
            market_trend = f"CRASHING 📉 ({price_change_24h:.1f}% 24h)"
            print("📉 Data Scientist: Market Crash Detected! Penalizing ALL volatile assets.")
            for op in opportunities:
                if op['type'] == 'Volatile':
                    op['score'] *= 0.5 # 50% penalty
                    op['learning_note'] = (op.get('learning_note', '') + " [CRASH PENALTY]").strip()
                    
        elif sentiment == "Bearish 🔴":
            market_trend = "Bearish 🐻"
            print("📉 Data Scientist: Sentiment is Bearish. Penalizing volatile strategies.")
            for op in opportunities:
                if op['type'] == 'Volatile':
                    op['score'] *= 0.8 # 20% penalty
                    op['learning_note'] = (op.get('learning_note', '') + " [Bearish Penalty]").strip()
        else:
            market_trend = f"Stable/Up 🐂 (${eth_price:,.2f} | {price_change_24h:+.1f}% 24h)"

    insights.insert(0, f"Market Sentiment: {sentiment} | Trend: {market_trend}")
    
    # QA/QC: Sanity Checks 🛡️
    # User requested: "is there any QA/QC on the machine learning?"
    qa_log = []
    for op in opportunities:
        # Check 1: APY Outliers (Likely scam or bug)
        if op['apy'] > 5000: # > 5,000%
            op['score'] = 0
            op['qa_flag'] = "FAIL: APY > 5000% (Suspicious)"
            qa_log.append(f"Removed {op['pool_id']} due to suspicious APY.")
        
        # Check 2: Volume/TVL Ratio (Liquidity Trap)
        # If Volume is < 1% of TVL, it might be illiquid/manipulated
        if op.get('tvl', 0) > 0 and (op.get('volume_1d', 0) / op.get('tvl', 1)) < 0.01:
            op['score'] *= 0.5
            op['qa_flag'] = "WARN: Low Vol/TVL Ratio"
            
    if qa_log:
        print(f"🕵️ QA/QC Report: {len(qa_log)} issues found.")
        for log in qa_log:
            print(f"   - {log}")

    report = {
        'timestamp': datetime.now().isoformat(),
        'market_sentiment': sentiment,
        'market_trend': market_trend,
        'eth_price': eth_price,
        'qa_log': qa_log,
        'insights': insights,
        'top_opportunities': [op for op in opportunities if op['score'] > 0][:20] # Filtered & Top 20
    }
    
    with open(OUTPUT_FILE, 'w') as f:
        json.dump(report, f, indent=2)
        
    print(f"✅ Data Scientist: Analysis complete. Report saved to {OUTPUT_FILE}")
    for insight in insights:
        print(f"   > {insight}")

if __name__ == "__main__":
    run_analysis()
