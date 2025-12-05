import json
import os
import math
import random
from datetime import datetime

# Paths
ALPHA_FILE = os.path.join(os.getcwd(), 'data', 'alpha_report.json')
BACKTEST_FILE = os.path.join(os.getcwd(), 'data', 'backtest_results.json')

# Constants
RISK_FREE_RATE = 0.03 # 3% annual risk-free rate
MIN_SHARPE_RATIO = 1.0 # Minimum acceptable Sharpe Ratio
SIMULATION_DAYS = 30

def load_json(filepath):
    if not os.path.exists(filepath): return {}
    with open(filepath, 'r') as f: return json.load(f)

def save_json(filepath, data):
    with open(filepath, 'w') as f: json.dump(data, f, indent=2)

def simulate_historical_data(apy, volatility_factor=0.2):
    """
    Simulates 30 days of daily returns based on APY and a volatility factor.
    """
    daily_yield = (apy / 100) / 365
    daily_volatility = daily_yield * volatility_factor 
    
    daily_returns = []
    for _ in range(SIMULATION_DAYS):
        # Box-Muller transform for normal distribution
        u1 = random.random()
        u2 = random.random()
        z = math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)
        ret = daily_yield + (daily_volatility * z)
        daily_returns.append(ret)
        
    return daily_returns

def calculate_sharpe_ratio(returns, risk_free_rate=RISK_FREE_RATE):
    n = len(returns)
    if n == 0: return 0
    
    mean_return = sum(returns) / n
    excess_return = mean_return - (risk_free_rate / 365)
    
    variance = sum((x - mean_return) ** 2 for x in returns) / n
    std_dev = math.sqrt(variance)
    
    if std_dev == 0: return 0
    
    # Annualize Sharpe Ratio
    sharpe = (excess_return / std_dev) * math.sqrt(365)
    return sharpe

def calculate_greeks(apy, volatility):
    """
    Estimates Greeks for a Liquidity Provision position (Short Straddle equivalent).
    """
    # Theta: Daily time decay (earnings from fees)
    theta = (apy / 100) / 365
    
    # Vega: Sensitivity to volatility (LPs are short vega)
    # We use the volatility factor as a proxy for Implied Volatility
    vega = -1 * volatility
    
    # Gamma: Curvature risk (LPs are short gamma)
    # Losses accelerate with large moves (Impermanent Loss)
    gamma = -0.5 * (volatility ** 2)
    
    return {
        "theta": round(theta, 5),
        "vega": round(vega, 4),
        "gamma": round(gamma, 4),
        "delta": "Neutral (0.0)" # Assuming delta-neutral entry
    }

def run_backtest():
    print("⏳ Backtester: Validating strategies against historical models...")
    
    alpha_data = load_json(ALPHA_FILE)
    candidates = alpha_data.get('top_opportunities', [])
    
    approved_strategies = []
    
    for strategy in candidates:
        pool_id = f"{strategy['project']}-{strategy['chain']}-{strategy['pool']}"
        apy = strategy['apy']
        
        # 1. Simulate Historical Data
        # We assume a base volatility of 20% (0.2) for volatile assets, 1% (0.01) for stables
        volatility = 0.01 if strategy.get('type') == 'Stable' else 0.2
        daily_returns = simulate_historical_data(apy, volatility)
        
        # 2. Calculate Metrics
        total_return = sum(daily_returns)
        sharpe_ratio = calculate_sharpe_ratio(daily_returns)
        max_drawdown = min(daily_returns) # Simplified "worst day"
        
        # 3. Calculate Greeks
        greeks = calculate_greeks(apy, volatility)
        
        passed = sharpe_ratio > MIN_SHARPE_RATIO
        status_icon = "✅" if passed else "❌"
        
        print(f"   {status_icon} {pool_id}: Sharpe: {sharpe_ratio:.2f} | Theta: {greeks['theta']} | Vega: {greeks['vega']}")
        
        if passed:
            strategy['backtest_metrics'] = {
                'sharpe_ratio': round(sharpe_ratio, 2),
                'simulated_30d_return': round(total_return * 100, 2),
                'max_drawdown_daily': round(max_drawdown * 100, 2),
                'greeks': greeks
            }
            approved_strategies.append(strategy)

    # Save Results
    results = {
        'timestamp': datetime.now().isoformat(),
        'total_candidates': len(candidates),
        'approved_strategies': len(approved_strategies),
        'strategies': approved_strategies
    }
    
    save_json(BACKTEST_FILE, results)
    
    # --- LEARNING STEP ---
    # Save performance data to Learning DB for the Data Scientist to use next time
    LEARNING_DB_FILE = os.path.join(os.getcwd(), 'data', 'learning_db.json')
    learning_db = load_json(LEARNING_DB_FILE)
    if not learning_db: learning_db = {'history': []}
    
    for strategy in candidates:
        # Find if this strategy passed or failed in this run
        # We look it up in approved_strategies list
        is_approved = any(s['pool'] == strategy['pool'] and s['chain'] == strategy['chain'] for s in approved_strategies)
        
        # Record the outcome
        record = {
            'timestamp': datetime.now().isoformat(),
            'chain': strategy['chain'],
            'project': strategy['project'],
            'pool': strategy['pool'],
            'passed': is_approved,
            'sharpe': strategy.get('backtest_metrics', {}).get('sharpe_ratio', 0)
        }
        learning_db['history'].append(record)
        
    save_json(LEARNING_DB_FILE, learning_db)
    print(f"🧠 Team Learning: Recorded {len(candidates)} outcomes to Learning DB.")

    print(f"\n✅ Backtest Complete. {len(approved_strategies)} strategies approved for Testnet.")

if __name__ == "__main__":
    run_backtest()
