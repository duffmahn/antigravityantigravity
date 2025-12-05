import fs from 'fs';
import path from 'path';
import { QuartersTheoryStrategy } from './strategies/QuartersTheoryStrategy.mjs';

// Mock Portfolio Manager for Backtesting
class MockPortfolio {
    constructor(startCapital) {
        this.startCapital = startCapital;
        this.tokens = { ETH: 0, USDC: startCapital };
        this.positions = [];
        this.trades = 0;
    }

    getTotalValue(price) {
        let total = this.tokens.USDC + (this.tokens.ETH * price);
        for (const pos of this.positions) {
            // Simplified position value (assuming full range for simplicity in mock, 
            // but for accurate backtest we should calculate based on ticks. 
            // For now, let's assume position holds the tokens directly)
            total += (pos.amount0 * price) + pos.amount1;
        }
        return total;
    }

    addLiquidity(amountETH, amountUSDC, tickLower, tickUpper) {
        if (this.tokens.ETH < amountETH) amountETH = this.tokens.ETH; // Cap at available
        if (this.tokens.USDC < amountUSDC) amountUSDC = this.tokens.USDC;

        this.tokens.ETH -= amountETH;
        this.tokens.USDC -= amountUSDC;

        const pos = {
            id: Date.now(),
            tickLower,
            tickUpper,
            amount0: amountETH, // ETH is token1 usually, but let's stick to simple naming
            amount1: amountUSDC
        };
        this.positions.push(pos);
        return pos;
    }

    removeLiquidity(id) {
        const index = this.positions.findIndex(p => p.id === id);
        if (index !== -1) {
            const pos = this.positions[index];
            this.tokens.ETH += pos.amount0;
            this.tokens.USDC += pos.amount1;
            this.positions.splice(index, 1);
        }
    }

    // Simplified swap for rebalancing
    swap(tokenIn, amountIn, price) {
        const FEE = 0.003;
        if (tokenIn === 'ETH') {
            this.tokens.ETH -= amountIn;
            this.tokens.USDC += amountIn * price * (1 - FEE);
        } else {
            this.tokens.USDC -= amountIn;
            this.tokens.ETH += (amountIn / price) * (1 - FEE);
        }
    }
}

async function runBacktest(quarterSize) {
    // Load Data
    const historyPath = path.join(process.cwd(), 'data', 'market_history.json');
    if (!fs.existsSync(historyPath)) {
        console.error("No market history found!");
        return;
    }
    const history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));

    // Initialize Strategy
    const strategy = new QuartersTheoryStrategy({ quarterSize });
    const portfolio = new MockPortfolio(10000);

    let activePosition = null;
    let lastPrice = 0;

    // Run Simulation
    for (const data of history) {
        const price = data.price || data.eth_price;
        if (!price) continue;

        lastPrice = price;

        // Initialize if needed
        if (!activePosition) {
            const { tickLower, tickUpper } = strategy.getRangeTicks(price);
            // Assume 50/50 split for simplicity of initialization
            const ethAmount = 5000 / price;
            const usdcAmount = 5000;
            portfolio.tokens.ETH = ethAmount;
            portfolio.tokens.USDC = usdcAmount;

            activePosition = portfolio.addLiquidity(ethAmount, usdcAmount, tickLower, tickUpper);
            continue;
        }

        // Analyze
        const analysis = await strategy.analyze(price, {}, activePosition, portfolio);

        if (analysis.shouldRebalance) {
            portfolio.trades++;
            portfolio.removeLiquidity(activePosition.id);

            // Rebalance logic (simplified: sell all to 50/50 and re-enter)
            // In reality, we'd swap specific amounts.
            const totalValue = portfolio.getTotalValue(price);
            portfolio.tokens.USDC = totalValue / 2;
            portfolio.tokens.ETH = (totalValue / 2) / price;

            const { tickLower, tickUpper } = analysis.newRange;
            activePosition = portfolio.addLiquidity(portfolio.tokens.ETH, portfolio.tokens.USDC, tickLower, tickUpper);
        }

        // Accrue Fees (Simplified: 0.05% of volume * share)
        // We lack volume data in market_history.json usually, unless we added it.
        // Let's assume a fixed APR of 20% for active liquidity as a baseline approximation
        if (activePosition) {
            const feeAPR = 0.20;
            const intervalYears = (3 * 60) / (365 * 24 * 60 * 60); // 3 mins per block approx
            const feeEarned = portfolio.getTotalValue(price) * feeAPR * intervalYears;
            portfolio.tokens.USDC += feeEarned; // Pay fees in USDC
        }
    }

    const finalValue = portfolio.getTotalValue(lastPrice);
    const pnl = finalValue - 10000;
    const startPrice = history[0].price || history[0].eth_price;
    const hodlValue = (5000 / startPrice) * lastPrice + 5000;
    const hodlPnL = hodlValue - 10000;

    return {
        quarterSize,
        finalValue,
        pnl,
        trades: portfolio.trades,
        hodlPnL
    };
}

async function optimize() {
    console.log("🧪 Backtesting Quarters Theory...");
    const sizes = [100, 250, 500, 1000];
    const results = [];

    for (const size of sizes) {
        const res = await runBacktest(size);
        if (res) results.push(res);
    }

    console.log("\n📊 Results:");
    console.table(results.map(r => ({
        Size: r.quarterSize,
        PnL: `$${r.pnl.toFixed(2)}`,
        Trades: r.trades,
        'vs HODL': `$${(r.pnl - r.hodlPnL).toFixed(2)}`
    })));

    const best = results.sort((a, b) => b.pnl - a.pnl)[0];
    console.log(`\n🏆 Best Quarter Size: $${best.quarterSize} (PnL: $${best.pnl.toFixed(2)})`);
}

optimize();
