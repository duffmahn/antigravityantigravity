import json
import os
from datetime import datetime

ALPHA_FILE = os.path.join(os.getcwd(), 'data', 'alpha_report.json')
PORTFOLIO_FILE = os.path.join(os.getcwd(), 'data', 'paper_portfolio.json')

INITIAL_CAPITAL = 10000 # Virtual USD per position

def load_json(filepath):
    if not os.path.exists(filepath): return {}
    with open(filepath, 'r') as f: return json.load(f)

def save_json(filepath, data):
    with open(filepath, 'w') as f: json.dump(data, f, indent=2)

def run_paper_trader():
    print("📉 Paper Trader: Managing virtual portfolio...")

    # 1. Load Alpha Report (Signals)
    alpha_data = load_json(ALPHA_FILE)
    top_opps = alpha_data.get('top_opportunities', [])
    
    # 2. Load Existing Portfolio
    portfolio = load_json(PORTFOLIO_FILE)
    if not portfolio:
        portfolio = {
            'created_at': datetime.now().isoformat(),
            'total_equity': 0,
            'positions': []
        }

    # 3. "Execute" Trades (Open new positions from top signals)
    # Simple logic: If we have < 5 positions, open top ones we don't have
    current_holdings = [p['pool_id'] for p in portfolio['positions']]
    
    for opp in top_opps[:5]:
        pool_id = f"{opp['project']}-{opp['chain']}-{opp['pool']}"
        
        if len(portfolio['positions']) >= 5:
            break
            
        if pool_id not in current_holdings:
            print(f"   🚀 Opening Position: {pool_id} with ${INITIAL_CAPITAL}")
            new_position = {
                'id': pool_id,
                'project': opp['project'],
                'chain': opp['chain'],
                'pool': opp['pool'],
                'entry_date': datetime.now().isoformat(),
                'entry_apy': opp['apy'],
                'initial_investment': INITIAL_CAPITAL,
                'current_value': INITIAL_CAPITAL, # Starts at par
                'accrued_fees': 0,
                'status': 'OPEN'
            }
            portfolio['positions'].append(new_position)

    # 4. Update Portfolio Valuation (Simulation)
    # In a real engine, we'd fetch current prices/ticks here.
    # For this v1 prototype, we'll simulate "Fee Accrual" based on APY
    # Value = Initial + (Initial * APY * time_elapsed)
    
    total_equity = 0
    now = datetime.now()
    
    for pos in portfolio['positions']:
        if pos['status'] != 'OPEN': continue
        
        entry_time = datetime.fromisoformat(pos['entry_date'])
        hours_elapsed = (now - entry_time).total_seconds() / 3600
        
        # Naive Fee Calculation: APY / 365 / 24 * hours
        # This is a simplification. Real LP PnL depends on price divergence (IL).
        # We will assume "Stable" price for now to test the pipeline.
        estimated_yield = (pos['entry_apy'] / 100) / 8760 * hours_elapsed * pos['initial_investment']
        
        pos['accrued_fees'] = round(estimated_yield, 4)
        pos['current_value'] = round(pos['initial_investment'] + estimated_yield, 2)
        
        total_equity += pos['current_value']
        
        print(f"   📊 {pos['id']}: ${pos['current_value']} (Fees: ${pos['accrued_fees']})")

    portfolio['total_equity'] = round(total_equity, 2)
    portfolio['last_updated'] = now.isoformat()

    save_json(PORTFOLIO_FILE, portfolio)
    print(f"✅ Paper Trader: Portfolio updated. Total Equity: ${total_equity}")

if __name__ == "__main__":
    run_paper_trader()
