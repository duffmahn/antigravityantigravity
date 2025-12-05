import math

def calculate_impermanent_loss(price_ratio_change):
    """
    Standard IL formula for V2 (approximates V3 full range).
    IL = (2 * sqrt(P_ratio)) / (1 + P_ratio) - 1
    """
    return (2 * math.sqrt(price_ratio_change)) / (1 + price_ratio_change) - 1

def simulate_hedged_lp(initial_capital, eth_price_entry, price_change_pct, collateral_type='USDC'):
    """
    Simulates a Delta-Neutral Hedged LP Strategy.
    :param collateral_type: 'USDC' (Stable) or 'ETH' (Volatile).
    """
    
    print(f"\n--- Simulation: ETH Price Change {price_change_pct*100:.1f}% | Collateral: {collateral_type} ---")
    
    # 1. Setup
    # Capital Split: 50% Collateral, 50% Wallet (for LP pairing)
    collateral_initial_usd = initial_capital / 2
    wallet_usdc = initial_capital / 2
    
    # If Collateral is ETH, we buy ETH with that 50% first.
    collateral_eth_amount = 0
    if collateral_type == 'ETH':
        collateral_eth_amount = collateral_initial_usd / eth_price_entry
    
    # Borrow ETH (Short)
    # We borrow enough to match the wallet USDC for the LP (50/50 pool)
    eth_borrowed_amount = wallet_usdc / eth_price_entry
    debt_value_entry = eth_borrowed_amount * eth_price_entry
    
    print(f"1. Initial State:")
    print(f"   Capital: ${initial_capital:,.2f}")
    if collateral_type == 'ETH':
        print(f"   Collateral: {collateral_eth_amount:.4f} ETH (${collateral_initial_usd:,.2f})")
    else:
        print(f"   Collateral: ${collateral_initial_usd:,.2f} USDC")
        
    print(f"   Debt: {eth_borrowed_amount:.4f} ETH (${debt_value_entry:,.2f})")
    print(f"   LP Position: {eth_borrowed_amount:.4f} ETH + ${wallet_usdc:,.2f} USDC")
    
    # 2. Price Move
    eth_price_exit = eth_price_entry * (1 + price_change_pct)
    price_ratio = eth_price_exit / eth_price_entry
    
    print(f"2. Price Move: ${eth_price_entry:,.2f} -> ${eth_price_exit:,.2f}")
    
    # 3. Outcomes
    
    # A. Collateral Value
    if collateral_type == 'ETH':
        collateral_value_exit = collateral_eth_amount * eth_price_exit
    else:
        collateral_value_exit = collateral_initial_usd # USDC stays $1 (approx)
        
    # B. Debt Value
    debt_value_exit = eth_borrowed_amount * eth_price_exit
    
    # C. LP Value (XYK Model)
    initial_lp_value = debt_value_entry + wallet_usdc
    lp_value_exit = initial_lp_value * math.sqrt(price_ratio)
    
    # D. Impermanent Loss
    hold_value_exit = (eth_borrowed_amount * eth_price_exit) + wallet_usdc
    impermanent_loss = lp_value_exit - hold_value_exit
    
    # 4. Net Position
    net_equity_exit = collateral_value_exit + lp_value_exit - debt_value_exit
    pnl = net_equity_exit - initial_capital
    
    # 5. Health Factor (Liquidation Risk)
    # HF = (Collateral * LiquidationThreshold) / Debt
    # Aave ETH Liquidation Threshold approx 82% (0.82)
    liquidation_threshold = 0.82
    health_factor = (collateral_value_exit * liquidation_threshold) / debt_value_exit
    
    print(f"3. Results:")
    print(f"   Collateral Value: ${collateral_value_exit:,.2f}")
    print(f"   Debt Value: ${debt_value_exit:,.2f}")
    print(f"   LP Value: ${lp_value_exit:,.2f}")
    print(f"   Net Equity: ${net_equity_exit:,.2f}")
    print(f"   Total PnL: ${pnl:,.2f} ({pnl/initial_capital*100:.2f}%)")
    print(f"   Health Factor: {health_factor:.2f} (Liquidation < 1.0)")
    
    if health_factor < 1.0:
        print("   💀 LIQUIDATED! Your collateral crashed too hard.")
    elif pnl > -100:
        print("   ✅ SURVIVED.")

# Run Scenarios
simulate_hedged_lp(10000, 3000, -0.20, 'USDC') # Strategy 11: The Chameleon (True Hedge)
simulate_hedged_lp(10000, 3000, -0.20, 'ETH')  # User Idea 1: ETH Col -> ETH Debt (Liquidation Safe, but not a Hedge)

# User Idea 2: "ETH Collateral -> Borrow ETH -> LP with USD"
# This implies:
# 1. Deposit ETH ($5k)
# 2. Borrow ETH ($2.5k)
# 3. Pair Borrowed ETH ($2.5k) + Wallet USD ($2.5k)
# Let's simulate this specific flow.
def simulate_eth_on_eth(initial_capital, eth_price_entry, price_change_pct):
    print(f"\n--- Simulation: ETH-on-ETH Strategy (Price Change {price_change_pct*100:.1f}%) ---")
    
    # Assumptions:
    # User has $10k Total Equity.
    # $5k is ETH (Collateral).
    # $5k is USDC (Wallet).
    # They borrow ETH against the $5k ETH Collateral.
    
    collateral_eth_value = initial_capital / 2
    wallet_usdc_value = initial_capital / 2
    
    collateral_eth_amount = collateral_eth_value / eth_price_entry
    
    # Borrow ETH to match Wallet USDC
    eth_borrowed_amount = wallet_usdc_value / eth_price_entry
    debt_value_entry = eth_borrowed_amount * eth_price_entry
    
    print(f"1. Initial State:")
    print(f"   Collateral: {collateral_eth_amount:.4f} ETH (${collateral_eth_value:,.2f})")
    print(f"   Wallet: ${wallet_usdc_value:,.2f} USDC")
    print(f"   Debt: {eth_borrowed_amount:.4f} ETH (${debt_value_entry:,.2f})")
    print(f"   LP Position: {eth_borrowed_amount:.4f} ETH (Borrowed) + ${wallet_usdc_value:,.2f} USDC")
    
    # 2. Price Move
    eth_price_exit = eth_price_entry * (1 + price_change_pct)
    price_ratio = eth_price_exit / eth_price_entry
    
    # 3. Outcomes
    # A. Collateral (ETH)
    collateral_value_exit = collateral_eth_amount * eth_price_exit
    
    # B. Debt (ETH)
    debt_value_exit = eth_borrowed_amount * eth_price_exit
    
    # C. LP (ETH+USDC)
    initial_lp_value = debt_value_entry + wallet_usdc_value
    lp_value_exit = initial_lp_value * math.sqrt(price_ratio)
    
    # D. Net Position
    # Net = Collateral + LP - Debt
    net_equity_exit = collateral_value_exit + lp_value_exit - debt_value_exit
    
    # Initial Equity was Collateral + Wallet = $10k
    pnl = net_equity_exit - initial_capital
    
    # E. Health Factor
    # HF = (Collateral * Threshold) / Debt
    # Both are ETH, so price cancels out! HF should be constant.
    liquidation_threshold = 0.82
    health_factor = (collateral_value_exit * liquidation_threshold) / debt_value_exit
    
    print(f"3. Results:")
    print(f"   Collateral Value: ${collateral_value_exit:,.2f}")
    print(f"   Debt Value: ${debt_value_exit:,.2f}")
    print(f"   LP Value: ${lp_value_exit:,.2f}")
    print(f"   Net Equity: ${net_equity_exit:,.2f}")
    print(f"   Total PnL: ${pnl:,.2f} ({pnl/initial_capital*100:.2f}%)")
    print(f"   Health Factor: {health_factor:.2f}")
    
    if health_factor < 1.0:
        print("   💀 LIQUIDATED!")
    elif pnl > 0:
        print("   💰 PROFIT")
    else:
        print("   📉 LOSS: You are still Net Long ETH.")

# User Idea 3: "Accumulation Strategy"
# "Borrow less ETH than collateral... bearish asset accrues faster bc of IL... dollars help impact"
def simulate_accumulation(initial_capital, eth_price_entry, price_change_pct):
    print(f"\n--- Simulation: Accumulation Strategy (Price Change {price_change_pct*100:.1f}%) ---")
    
    # Assumptions:
    # User has $10k Total Equity.
    # Split: $5k ETH (Collateral) + $5k USD (Wallet).
    # Action: Borrow ETH to match the $5k USD in Wallet.
    
    collateral_eth_value = initial_capital / 2
    wallet_usdc_value = initial_capital / 2
    
    collateral_eth_amount = collateral_eth_value / eth_price_entry
    
    # Borrow ETH to match Wallet USDC ($5k)
    # LTV Check: Borrowing $5k against $5k Collateral = 100% LTV. Impossible.
    # We must borrow LESS.
    # Let's assume we borrow Max Safe LTV (e.g., 50% of Collateral = $2.5k).
    # Then we only use $2.5k of our Wallet USD to LP.
    # The remaining $2.5k USD sits idle (or earns yield).
    
    borrow_value = collateral_eth_value * 0.5 # 50% LTV
    eth_borrowed_amount = borrow_value / eth_price_entry
    
    lp_usdc_amount = borrow_value # Match the borrowed ETH value
    idle_usdc = wallet_usdc_value - lp_usdc_amount
    
    print(f"1. Initial State:")
    print(f"   Collateral: {collateral_eth_amount:.4f} ETH (${collateral_eth_value:,.2f})")
    print(f"   Wallet Used: ${lp_usdc_amount:,.2f} USDC (Idle: ${idle_usdc:,.2f})")
    print(f"   Debt: {eth_borrowed_amount:.4f} ETH (${borrow_value:,.2f})")
    print(f"   LP Position: {eth_borrowed_amount:.4f} ETH (Borrowed) + ${lp_usdc_amount:,.2f} USDC")
    
    # 2. Price Move
    eth_price_exit = eth_price_entry * (1 + price_change_pct)
    price_ratio = eth_price_exit / eth_price_entry
    
    # 3. Outcomes
    
    # A. Collateral (ETH) - Drops in value
    collateral_value_exit = collateral_eth_amount * eth_price_exit
    
    # B. Debt (ETH) - Drops in USD value, but amount is fixed
    debt_value_exit = eth_borrowed_amount * eth_price_exit
    
    # C. LP (ETH+USDC) - Accumulates ETH in a crash
    # V2 Formula: x_new = x_old / sqrt(price_ratio)
    # y_new = y_old * sqrt(price_ratio)
    # Value = 2 * sqrt(x_old * y_old * price_ratio * price_entry?) 
    # Simpler: Value = Initial_Value * sqrt(price_ratio)
    
    initial_lp_value = borrow_value + lp_usdc_amount # $5k
    lp_value_exit = initial_lp_value * math.sqrt(price_ratio)
    
    # Calculate LP Token Composition
    # x (ETH) = (LP_Value / 2) / Price
    lp_eth_exit = (lp_value_exit / 2) / eth_price_exit
    lp_usdc_exit = lp_value_exit / 2
    
    # D. Net Position
    net_equity_exit = collateral_value_exit + lp_value_exit + idle_usdc - debt_value_exit
    pnl = net_equity_exit - initial_capital
    
    # E. "Accumulation" Check
    # Did we accumulate enough ETH in the LP to pay off the debt AND have extra?
    # We borrowed 'eth_borrowed_amount'.
    # We now have 'lp_eth_exit'.
    surplus_eth = lp_eth_exit - eth_borrowed_amount
    
    # F. Benchmark (Hold)
    # Hold Strategy: Keep $5k ETH + $5k USD.
    hold_equity = (collateral_eth_amount * eth_price_exit) + wallet_usdc_value
    
    print(f"3. Results:")
    print(f"   Collateral Value: ${collateral_value_exit:,.2f}")
    print(f"   LP Value: ${lp_value_exit:,.2f} (ETH: {lp_eth_exit:.4f}, USDC: ${lp_usdc_exit:,.2f})")
    print(f"   Debt Value: ${debt_value_exit:,.2f} ({eth_borrowed_amount:.4f} ETH)")
    print(f"   Net Equity: ${net_equity_exit:,.2f} (vs Hold: ${hold_equity:,.2f})")
    print(f"   Total PnL: ${pnl:,.2f} ({pnl/initial_capital*100:.2f}%)")
    print(f"   ETH Surplus in LP: {surplus_eth:.4f} ETH")
    
    if net_equity_exit > hold_equity:
        print("   ✅ BEAT HOLDING: The strategy saved money vs just holding.")
    else:
        print("   ❌ UNDERPERFORMED: Holding was safer.")

simulate_accumulation(10000, 3000, -0.50) # 50% Crash
