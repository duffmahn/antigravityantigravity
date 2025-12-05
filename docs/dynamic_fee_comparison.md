# Dynamic Fees: Strategy vs Hook

## TL;DR

**You have:** `DynamicFeeStrategy` - Suggests fees, doesn't change them
**You need:** `DynamicFeeHook` - Actually changes pool fees dynamically ✅ **CREATED**

---

## Comparison

### DynamicFeeStrategy (What You Had)

**Type:** Strategy (analysis only)
**Location:** `scripts/strategies/DynamicFeeStrategy.mjs`

**What it does:**
```javascript
// Analyzes market and SUGGESTS a fee
analysis.suggestedFee = 0.003; // "You should use 0.3%"
return analysis; // But doesn't actually change anything
```

**Limitations:**
- ❌ Doesn't actually change pool fees
- ❌ Requires manual intervention
- ❌ Not a Uniswap V4 hook
- ✅ Good for backtesting/analysis

---

### DynamicFeeHook (What You Now Have)

**Type:** Uniswap V4 Hook (real-time execution)
**Location:** `scripts/hooks/DynamicFeeHook.mjs`

**What it does:**
```javascript
// Actually CHANGES the pool fee dynamically
afterSwap() {
    const newFee = this.determineOptimalFee();
    this.changeFee(newFee); // Pool fee is now changed!
}
```

**Features:**
- ✅ Changes pool fees in real-time
- ✅ Responds to market conditions automatically
- ✅ True Uniswap V4 hook
- ✅ Tracks fee changes and statistics

---

## Fee Tiers

Both use similar logic, but the hook actually applies them:

| Condition | Fee | Reason |
|-----------|-----|--------|
| Crash (vol > 10%) | 3.00% | Extreme protection |
| High vol (> 5%) | 1.00% | Risk compensation |
| Low Theta/Gamma (< 1) | 1.00% | Risk > Reward |
| Medium T/G (1-3) | 0.30% | Standard |
| Normal | 0.05% | Base fee |
| High T/G (> 10) | 0.01% | Volume grab |

---

## How DynamicFeeHook Works

### Hook Points

**1. beforeSwap**
- Checks for MEV attacks
- Emergency fee increase if risk > 80
- Passes current fee to context

**2. afterSwap** (main logic)
- Calculates Theta/Gamma ratio
- Determines optimal fee
- Changes fee if needed (with cooldown)
- Tracks fees collected

### Fee Change Logic

```javascript
// Only changes fee if:
1. New fee is different
2. Cooldown period passed (1 minute)
3. Change is significant (>10% difference)
```

### Example Flow

```
Swap 1: Vol 2%, Ratio 5 → Fee: 0.05%
Swap 2: Vol 6%, Ratio 2 → Fee: 1.00% (volatility spike!)
Swap 3: Vol 3%, Ratio 8 → Fee: 0.05% (back to normal)
Swap 4: Vol 2%, Ratio 15 → Fee: 0.01% (volume grab)
```

---

## Integration

### Add to HookManager

```javascript
import { DynamicFeeHook } from './hooks/DynamicFeeHook.mjs';

const dynamicFeeHook = new DynamicFeeHook({
    feeChangeCooldown: 60000 // 1 minute
});

hookManager.register(dynamicFeeHook);
```

### Trigger in Trading Loop

```javascript
// Before swap
await hookManager.trigger('beforeSwap', {
    price,
    portfolio,
    indicators,
    mevRiskLevel
});

// Execute swap with current fee
const currentFee = dynamicFeeHook.getCurrentFee();

// After swap
await hookManager.trigger('afterSwap', {
    price,
    portfolio,
    indicators,
    volume: swapVolume
});
```

---

## Benefits of Using the Hook

1. **Automatic Fee Optimization**
   - No manual intervention needed
   - Responds to market in real-time

2. **MEV Protection**
   - Emergency fee increase during attacks
   - Discourages sandwich attacks with high fees

3. **Revenue Optimization**
   - High fees during volatility (capture risk premium)
   - Low fees during calm periods (capture volume)

4. **Statistics Tracking**
   - Total fee changes
   - Average fee
   - Fees collected
   - Fee change history

---

## When to Use Each

### Use DynamicFeeStrategy When:
- Backtesting
- Analyzing historical data
- Planning fee structures
- Not using Uniswap V4 hooks

### Use DynamicFeeHook When:
- Live trading
- Using Uniswap V4
- Want automatic fee adjustments
- Need MEV protection via fees

---

## Recommendation

✅ **Use BOTH:**
- Keep `DynamicFeeStrategy` for backtesting
- Add `DynamicFeeHook` for live trading
- They use the same logic, but hook actually executes it

The hook is now created and ready to integrate!
