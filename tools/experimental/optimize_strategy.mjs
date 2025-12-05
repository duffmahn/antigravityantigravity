import fs from 'fs';
import path from 'path';

const JOURNAL_PATH = path.join(process.cwd(), 'data', 'journal.json');
const CONFIG_PATH = path.join(process.cwd(), 'config', 'strategy_config.json');

function optimize() {
    console.log("🧠 Starting Autonomous Optimization...");

    if (!fs.existsSync(JOURNAL_PATH)) {
        console.error("❌ Journal not found. Cannot optimize.");
        return;
    }

    const journal = JSON.parse(fs.readFileSync(JOURNAL_PATH, 'utf8'));
    const trades = journal.trades;

    if (trades.length < 10) {
        console.log("⚠️ Not enough data to optimize yet.");
        return;
    }

    // 1. Analyze Performance
    // Calculate Volatility (Std Dev of Price Returns)
    const prices = trades.map(t => t.price);
    let returns = [];
    for (let i = 1; i < prices.length; i++) {
        returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }

    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - meanReturn, 2), 0) / returns.length;
    const volatility = Math.sqrt(variance); // Per tick volatility

    // Calculate Fee Efficiency (Fees / Volume or Fees / TVL)
    const totalFees = journal.performance.feesCollected || 0;
    const tvl = journal.currentValue;
    const feeYield = totalFees / tvl;

    console.log(`📊 Analysis: Volatility=${(volatility * 100).toFixed(4)}% | FeeYield=${(feeYield * 100).toFixed(4)}%`);

    // 2. Load Current Config
    let config = {
        baseWidth: 0.10,
        compoundThreshold: 5.0,
        rebalanceThreshold: 0.05,
        biasFactor: 1.0,
        volatilityMultiplier: 1.0,
        trendFollow: true
    };

    if (fs.existsSync(CONFIG_PATH)) {
        config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }

    // 3. Optimization Logic (Heuristics)
    let changes = [];

    // Rule A: High Volatility -> Widen Range (Increase Multiplier)
    // Target Volatility (per tick) ~ 0.01%? 
    const TARGET_VOL = 0.0001;

    if (volatility > TARGET_VOL * 2) {
        config.volatilityMultiplier = Math.min(config.volatilityMultiplier * 1.1, 3.0);
        changes.push(`High Volatility -> Widened Range (Mult: ${config.volatilityMultiplier.toFixed(2)})`);
    } else if (volatility < TARGET_VOL * 0.5) {
        config.volatilityMultiplier = Math.max(config.volatilityMultiplier * 0.9, 0.5);
        changes.push(`Low Volatility -> Narrowed Range (Mult: ${config.volatilityMultiplier.toFixed(2)})`);
    }

    // Rule B: High Fees -> Tighten Thresholds (Compound Faster)
    if (feeYield > 0.01) { // >1% yield in this session
        config.compoundThreshold = Math.max(config.compoundThreshold - 1.0, 1.0);
        changes.push(`High Yield -> Faster Compounding (Thresh: $${config.compoundThreshold})`);
    }

    // 4. Save Config
    if (changes.length > 0) {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 4));
        console.log("✅ Optimization Applied:");
        changes.forEach(c => console.log(`   - ${c}`));
    } else {
        console.log("✨ Strategy is optimal. No changes.");
    }
}

optimize();
