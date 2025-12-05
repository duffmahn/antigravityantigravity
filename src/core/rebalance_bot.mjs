import { ethers } from 'ethers';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import 'dotenv/config';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from 'dotenv';
import { PortfolioStateManager } from './PortfolioStateManager.mjs';
import config from './ConfigManager.mjs';
import { TickMath, SqrtPriceMath, FullMath } from '@uniswap/v3-sdk';
import JSBI from 'jsbi';
import { RecipeManager } from '../recipes/RecipeManager.mjs';
import { removeLiquidityUniswap, swapUniswap, addLiquidityUniswap } from '../recipes/uniswap_lp.mjs';
import { WhaleDetector } from '../utils/WhaleDetector.mjs';
import { MempoolWatcher } from '../security/MempoolWatcher.mjs';

dotenv.config({ path: '.env.local' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Strategies
import { BollingerBandStrategy } from '../strategies/BollingerBandStrategy.mjs';
import { VolatilityAdaptiveStrategy } from '../strategies/VolatilityAdaptiveStrategy.mjs';
import { TrendFollowingStrategy } from '../strategies/TrendFollowingStrategy.mjs';
import { InventoryManagementStrategy } from '../strategies/InventoryManagementStrategy.mjs';
import { RSI_MACD_Strategy } from '../strategies/RSI_MACD_Strategy.mjs';
import { QuartersTheoryStrategy } from '../strategies/QuartersTheoryStrategy.mjs';
import { DynamicFeeStrategy } from '../strategies/DynamicFeeStrategy.mjs';
import { DynamicFeeVolStrategy } from '../strategies/DynamicFeeVolStrategy.mjs';
import { HybridStrategy } from '../strategies/HybridStrategy.mjs';
import { ThetaGammaOptimizedStrategy } from '../strategies/ThetaGammaOptimizedStrategy.mjs';
import { HookManager } from '../hooks/HookManager.mjs';
import { JITLiquidityHook } from '../hooks/JITLiquidityHook.mjs';
import { ProfitTakingHook } from '../hooks/ProfitTakingHook.mjs';
import { FlashLoanArbHook } from '../hooks/FlashLoanArbHook.mjs';
import { DynamicFeeHook } from '../hooks/DynamicFeeHook.mjs';
import { MEVProtectionHook } from '../hooks/MEVProtectionHook.mjs';
import { VolatilityMeasurementHook } from '../hooks/VolatilityMeasurementHook.mjs';
import { AccountingHook } from '../hooks/AccountingHook.mjs';
import { BollingerBands, RSI, EMA, MACD } from 'technicalindicators';

// Configuration - Now loaded from ConfigManager
const chain = config.getChain();
const WETH_ADDRESS = chain?.tokens?.WETH || '0x980B62Da83eFf3D4576C647993b0c1D7faf17c73';
const USDC_ADDRESS = chain?.tokens?.USDC || '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d';
const TICK_SPACING = config.getStrategy('_defaults').tickSpacing || 60;
const JOURNAL_PATH = process.env.JOURNAL_FILE || path.join(process.cwd(), 'data', 'journal.json');

// Initialize Hooks (in execution order)
const hookManager = new HookManager();

// Measurement hooks (run first in beforeSwap)
const volatilityHook = new VolatilityMeasurementHook();
const accountingHook = new AccountingHook();

// Protection & optimization hooks
const mevProtectionHook = new MEVProtectionHook();
const dynamicFeeHook = new DynamicFeeHook();

// MEV capture hooks
const flashLoanHook = new FlashLoanArbHook();
const jitHook = new JITLiquidityHook();
const profitHook = new ProfitTakingHook({
    compoundRatio: 1.0,
    profitThreshold: config.get('trading.compoundThreshold', 5)
});

// Register hooks in priority order
hookManager.register(volatilityHook);      // 1. Measure volatility first
hookManager.register(accountingHook);       // 2. Take portfolio snapshot
hookManager.register(mevProtectionHook);    // 3. Check MEV risk
hookManager.register(dynamicFeeHook);       // 4. Adjust fees
hookManager.register(flashLoanHook);        // 5. Capture arbitrage
hookManager.register(jitHook);              // 6. Handle JIT liquidity
hookManager.register(profitHook);           // 7. Compound profits

// Load Strategy Config from ConfigManager (with legacy fallback)
let strategyConfig = config.getStrategy('_defaults');
function priceToSqrtRatioX96(price) {
    const sqrtPrice = Math.sqrt(price);
    const Q96 = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));
    const sqrtPriceX96 = JSBI.divide(
        JSBI.multiply(JSBI.BigInt(Math.floor(sqrtPrice * 1000000)), Q96),
        JSBI.BigInt(1000000)
    );
    return sqrtPriceX96;
}

class PortfolioManager {
    constructor(startCapital) {
        this.startCapital = startCapital;
        this.tokens = {
            ETH: 0,
            USDC: startCapital
        };
        this.positions = []; // Array of { tokenId, liquidity, tickLower, tickUpper, amount0, amount1 }
        this.trades = [];
        this.performance = {
            totalTrades: 0,
            pnl: 0,
            pnlPercent: 0
        };
        this.hodlValue = startCapital;
    }

    // Get total value in USDC
    getTotalValue(currentPrice) {
        let total = this.tokens.USDC + (this.tokens.ETH * currentPrice);

        for (const pos of this.positions) {
            // Estimate position value
            const lowerPrice = Math.pow(1.0001, pos.tickLower);
            const upperPrice = Math.pow(1.0001, pos.tickUpper);

            if (currentPrice < lowerPrice) {
                total += (pos.amount0 * currentPrice) + pos.amount1;
            } else if (currentPrice > upperPrice) {
                total += (pos.amount0 * currentPrice) + pos.amount1;
            } else {
                total += (pos.amount0 * currentPrice) + pos.amount1;
            }
        }
        return total;
    }

    swap(tokenIn, amountIn, currentPrice) {
        const FEE = 0.003; // 0.3%
        const SLIPPAGE = 0.001; // 0.1%

        if (tokenIn === 'ETH') {
            if (this.tokens.ETH < amountIn) throw new Error(`Insufficient ETH: ${this.tokens.ETH} < ${amountIn}`);
            this.tokens.ETH -= amountIn;
            const amountOut = amountIn * currentPrice * (1 - FEE - SLIPPAGE);
            this.tokens.USDC += amountOut;
            return amountOut;
        } else {
            if (this.tokens.USDC < amountIn) throw new Error(`Insufficient USDC: ${this.tokens.USDC} < ${amountIn}`);
            this.tokens.USDC -= amountIn;
            const amountOut = (amountIn / currentPrice) * (1 - FEE - SLIPPAGE);
            this.tokens.ETH += amountOut;
            return amountOut;
        }
    }

    addLiquidity(amountETH, amountUSDC, tickLower, tickUpper) {
        if (this.tokens.ETH < amountETH) throw new Error(`Insufficient ETH for LP: ${this.tokens.ETH} < ${amountETH}`);
        if (this.tokens.USDC < amountUSDC) throw new Error(`Insufficient USDC for LP: ${this.tokens.USDC} < ${amountUSDC}`);

        const position = {
            id: PortfolioManager.nextId++,
            tokenId: PortfolioManager.nextId++, // Mock Token ID
            tickLower,
            tickUpper,
            amount0: amountETH,
            amount1: amountUSDC,
            liquidity: JSBI.BigInt(1000000) // Mock liquidity unit
        };

        // Deduct tokens
        this.tokens.ETH -= amountETH;
        this.tokens.USDC -= amountUSDC;

        this.positions.push(position);
        return position;
    }

    removeLiquidity(tokenId, currentPrice) {
        const posIndex = this.positions.findIndex(p => p.tokenId === tokenId);
        if (posIndex === -1) throw new Error("Position not found");

        const pos = this.positions[posIndex];
        const lowerPrice = Math.pow(1.0001, pos.tickLower);
        const upperPrice = Math.pow(1.0001, pos.tickUpper);

        let ethAmount = 0;
        let usdcAmount = 0;

        if (currentPrice < lowerPrice) {
            ethAmount = pos.amount0 + (pos.amount1 / currentPrice);
        } else if (currentPrice > upperPrice) {
            usdcAmount = pos.amount1 + (pos.amount0 * currentPrice);
        } else {
            const range = upperPrice - lowerPrice;
            const progress = (currentPrice - lowerPrice) / range;
            const totalValue = (pos.amount0 * currentPrice) + pos.amount1;
            usdcAmount = totalValue * progress;
            ethAmount = (totalValue * (1 - progress)) / currentPrice;
        }

        this.tokens.ETH += ethAmount;
        this.tokens.USDC += usdcAmount;

        this.positions.splice(posIndex, 1);
        return { eth: ethAmount, usdc: usdcAmount };
    }

    // Simulate Fee Accrual (V4 Hook Logic)
    accrueFees(price, volatility, feeRate) {
        // Model assumptions
        const BASE_DAILY_TURNOVER = 0.10; // 10% of TVL per day
        const TICKS_PER_DAY = 24; // Hourly data
        const BASE_VOLUME_PER_TICK = BASE_DAILY_TURNOVER / TICKS_PER_DAY;

        const VOLATILITY_FACTOR = 1 + (volatility * 10); // High vol = High volume
        const ELASTICITY = 1.5;
        const BASE_FEE = 0.0005; // 0.05%

        // Volume Impact: Higher fees reduce volume, but high volatility makes volume less sensitive (inelastic)
        // Let's model elasticity decreasing with volatility?
        // For simplicity: Volume = Base * Vol * (BaseFee / Fee)^Elasticity
        const feeImpact = Math.pow(BASE_FEE / feeRate, ELASTICITY);

        const volumeShare = BASE_VOLUME_PER_TICK * VOLATILITY_FACTOR * feeImpact;

        // Calculate Fees for each position
        let totalFees = 0;
        for (const pos of this.positions) {
            // Estimate position value
            const lowerPrice = Math.pow(1.0001, pos.tickLower);
            const upperPrice = Math.pow(1.0001, pos.tickUpper);

            // Only accrue fees if price is in range
            if (price >= lowerPrice && price <= upperPrice) {
                const posValue = (pos.amount0 * price) + pos.amount1;
                const volume = posValue * volumeShare;
                const fees = volume * feeRate;

                // Add fees to USDC balance (simplified)
                this.tokens.USDC += fees;
                totalFees += fees;
            }
        }

        if (totalFees > 0) {
            this.performance.feesCollected = (this.performance.feesCollected || 0) + totalFees;
            // console.log(`💰 Fees: +$${totalFees.toFixed(2)} (Rate: ${(feeRate*100).toFixed(2)}%)`);
        }
        return totalFees;
    }

    // Get total value in ETH
    getTotalValueETH(currentPrice) {
        return this.getTotalValue(currentPrice) / currentPrice;
    }

    logTrade(action, details, price, mode) {
        const totalValue = this.getTotalValue(price);
        const totalValueETH = this.getTotalValueETH(price);

        // Calculate PnL in ETH
        // Start Capital was 10000 USDC.
        // Start Capital in ETH (at current price) = 10000 / price.
        // Wait, PnL in ETH should be: Current ETH Value - Start ETH Value (at start time).
        // But we don't track start price.
        // Alternative: PnL ETH = (Total Value USD - Start Capital USD) / Price.
        // This represents the "Purchasing Power" gain in ETH terms.
        const startCapitalETH = this.startCapital / price; // Approx if we converted now? No.

        // Let's track PnL against "Holding ETH".
        // Hodl Value is already tracked (Start Capital held in ETH).
        // So PnL ETH = TotalValueETH - (StartCapital / StartPrice)?
        // We don't have StartPrice easily accessible here without tracking it.
        // Let's use: PnL ETH = (Total Value - Start Capital) / Price.
        // This shows how much more/less ETH we have compared to if we held USD.

        const pnlETH = (totalValue - this.startCapital) / price;

        const trade = {
            timestamp: new Date().toISOString(),
            action,
            price,
            details,
            portfolioValue: totalValue,
            portfolioValueETH: totalValueETH,
            pnlETH: pnlETH,
            feesCollected: this.performance.feesCollected || 0,
            hodlValue: this.hodlValue,
            outperformance: totalValue - this.hodlValue
        };
        this.trades.push(trade);
        this.performance.totalTrades++;
        this.performance.pnl = totalValue - this.startCapital;
        this.performance.pnlPercent = (this.performance.pnl / this.startCapital) * 100;

        if (mode !== 'BACKTEST') {
            fs.mkdirSync(path.dirname(JOURNAL_PATH), { recursive: true });
            fs.writeFileSync(JOURNAL_PATH, JSON.stringify({
                startCapital: this.startCapital,
                currentValue: totalValue,
                currentValueETH: totalValueETH,
                reserve: this.reserve || 0, // Log Reserve
                positions: this.tokens,
                performance: this.performance,
                trades: this.trades
            }, null, 2));
            console.log(`   📝 Logged: ${action} @ $${price.toFixed(2)}`);
        }
    }
}
PortfolioManager.nextId = 1;

// Price Providers
class PriceProvider {
    async next() { throw new Error("Not implemented"); }
}

class RandomPriceProvider extends PriceProvider {
    constructor() {
        super();
        this.tickCount = 0;
        this.currentPrice = 3000;
    }

    async next() {
        this.tickCount++;
        const drift = (Math.random() * 200) - 100;
        this.currentPrice = 3000 + drift;
        return { price: this.currentPrice, done: false };
    }
}

class HistoricalPriceProvider extends PriceProvider {
    constructor(filePath) {
        super();
        this.data = [];
        this.index = 0;
        this.filePath = filePath;
    }

    async initialize() {
        if (fs.existsSync(this.filePath)) {
            const raw = fs.readFileSync(this.filePath, 'utf8');
            this.data = JSON.parse(raw);
            console.log(`   📂 Loaded ${this.data.length} historical records.`);
        } else {
            console.error(`   ❌ File not found: ${this.filePath}`);
        }
    }

    async next() {
        if (this.index >= this.data.length) {
            return { price: null, done: true };
        }
        const record = this.data[this.index++];
        return { price: record.eth_price, done: false, timestamp: record.timestamp };
    }
}

class LivePriceProvider extends PriceProvider {
    constructor(client, poolAddress) {
        super();
        this.client = client;
        this.poolAddress = poolAddress;
        this.poolAbi = [{
            name: 'slot0',
            type: 'function',
            stateMutability: 'view',
            inputs: [],
            outputs: [
                { name: 'sqrtPriceX96', type: 'uint160' },
                { name: 'tick', type: 'int24' },
                { name: 'observationIndex', type: 'uint16' },
                { name: 'observationCardinality', type: 'uint16' },
                { name: 'observationCardinalityNext', type: 'uint16' },
                { name: 'feeProtocol', type: 'uint8' },
                { name: 'unlocked', type: 'bool' }
            ]
        }];
    }

    async next() {
        // Rate Limit: Wait 1 second (faster for local fork)
        await new Promise(resolve => setTimeout(resolve, 1000));

        try {
            const slot0 = await this.client.readContract({
                address: this.poolAddress,
                abi: this.poolAbi,
                functionName: 'slot0'
            });

            const sqrtPriceX96 = slot0[0];
            const rawPrice = (Number(sqrtPriceX96) / (2 ** 96)) ** 2;

            let price;
            if (process.env.CHAIN === 'sepolia') {
                // Sepolia Pool: Token0=USDC (6), Token1=WETH (18)
                // RawPrice = Token1/Token0 (WETH units / USDC units)
                // We want Price = USDC / WETH
                // Price = (1 / RawPrice) * 10^(18-6) = (1 / RawPrice) * 10^12
                price = (1 / rawPrice) * (10 ** 12);
            } else {
                // Default/Mainnet assumption: Token0=WETH, Token1=USDC (or handled such that Raw * 10^12 works?)
                // Actually original code was Raw * 10^12.
                // If Token0=WETH, Token1=USDC. Raw = USDC/WETH.
                // Price = Raw * 10^(18-6)? No, 10^(6-18) would be 10^-12.
                // Let's assume original code worked for whatever pool it was designed for.
                // But for Sepolia we KNOW we need to invert.
                price = rawPrice * (10 ** 12);
            }

            return { price: price, done: false, timestamp: new Date().toISOString() };
        } catch (e) {
            console.error("Error fetching live price:", e);
            return { price: null, done: false };
        }
    }
}

// Transaction Manager
class TransactionManager {
    constructor() {
        this.inTransaction = false;
        this.backupState = null;
    }

    start(currentPortfolio) {
        this.inTransaction = true;
        this.backupState = {
            tokens: { ...currentPortfolio.tokens },
            positions: JSON.parse(JSON.stringify(currentPortfolio.positions)),
            performance: { ...currentPortfolio.performance }
        };
    }

    commit() {
        this.inTransaction = false;
        this.backupState = null;
    }

    rollback(currentPortfolio) {
        if (!this.inTransaction || !this.backupState) return;
        currentPortfolio.tokens = this.backupState.tokens;
        currentPortfolio.positions = this.backupState.positions;
        currentPortfolio.performance = this.backupState.performance;
        this.inTransaction = false;
        this.backupState = null;
    }
}

export async function runBot(options = {}) {
    // Parse Args or use Options
    const args = process.argv.slice(2);
    const getArg = (key) => {
        if (options[key]) return options[key];
        const arg = args.find(a => a.startsWith(`--${key}=`));
        return arg ? arg.split('=')[1] : null;
    };

    const MODE = options.mode || getArg('mode') || 'SIMULATION';
    const STRATEGY_NAME = options.strategyName || process.env.STRATEGY || getArg('strategy') || 'BollingerBand';
    const STRATEGY_CONFIG_JSON = options.strategyConfig ? JSON.stringify(options.strategyConfig) : getArg('config');
    const SILENT = options.silent || false;
    const JOURNAL_FILE = options.journalFile || path.join(process.cwd(), 'data', 'journal.json');
    const poolAddress = strategyConfig?.poolAddress || '0x3289680dd4d6c10bb19b899729cda5eef58aeff1';

    if (!SILENT) {
        console.log(`🤖 Paper Trading Bot: Initializing (${MODE} Mode)...`);
        console.log(`   🧠 Strategy: ${STRATEGY_NAME}`);
    }

    let strategyConfig = {};
    if (STRATEGY_CONFIG_JSON) {
        try {
            strategyConfig = JSON.parse(STRATEGY_CONFIG_JSON);
        } catch (e) {
            console.error("Invalid config JSON:", e);
        }
    }

    // Initialize State Manager
    const stateManager = new PortfolioStateManager();

    // Initialize Portfolio with persistent state
    const START_CAPITAL = 10000;
    const portfolio = new PortfolioManager(START_CAPITAL);

    // Try to restore previous state (for live trading continuity)
    if (MODE === 'LIVE') {
        const savedState = stateManager.loadState();
        if (savedState) {
            stateManager.restorePortfolio(portfolio, savedState);
        }
    }

    portfolio.totalTrades = portfolio.totalTrades || 0;
    portfolio.feesCollected = portfolio.feesCollected || 0;

    // Track time
    const startTime = Date.now();

    let activePosition = null;
    const txManager = new TransactionManager();

    // Load Journal if not Backtest
    if (MODE !== 'BACKTEST' && fs.existsSync(JOURNAL_PATH)) {
        try {
            const loadedPortfolio = JSON.parse(fs.readFileSync(JOURNAL_PATH, 'utf8'));
            portfolio = new PortfolioManager(loadedPortfolio.startCapital);
            portfolio.tokens = loadedPortfolio.positions || { ETH: 0, USDC: loadedPortfolio.startCapital };
            portfolio.trades = loadedPortfolio.trades || [];
            portfolio.performance = loadedPortfolio.performance || { totalTrades: 0, pnl: 0, pnlPercent: 0 };
            portfolio.hodlValue = loadedPortfolio.hodlValue || loadedPortfolio.startCapital;

            // Restore active position if any (simplified: just take first position)
            if (portfolio.positions.length > 0) {
                activePosition = portfolio.positions[0];
            }
        } catch (e) {
            console.error("Failed to load journal:", e.message);
        }
    } else if (MODE === 'BACKTEST' && fs.existsSync(JOURNAL_PATH)) {
        // Clean up journal for backtest
        try {
            fs.unlinkSync(JOURNAL_PATH);
        } catch (e) { }
    }

    // In SIMULATION default, if no journal, we might want a mock position?
    // The original code had a mock position.
    if (MODE === 'SIMULATION' && !activePosition && portfolio.positions.length === 0) {
        // Optional: Start with a mock position for demo purposes
        // activePosition = { tokenId: 1001, tickLower: -200000, tickUpper: -190000 };
        // portfolio.positions.push({ ...activePosition, amount0: 0, amount1: 10000, liquidity: JSBI.BigInt(1000000) });
    }

    // ... (imports)

    const manager = new RecipeManager(MODE);
    await manager.initialize();

    let strategy;
    switch (STRATEGY_NAME) {
        case 'VolatilityAdaptive': strategy = new VolatilityAdaptiveStrategy(strategyConfig); break;
        case 'TrendFollowing': strategy = new TrendFollowingStrategy(strategyConfig); break;
        case 'BollingerBand': strategy = new BollingerBandStrategy(strategyConfig); break;
        case 'InventoryManagement': strategy = new InventoryManagementStrategy(strategyConfig); break;
        case 'RSI_MACD_Strategy': strategy = new RSI_MACD_Strategy(strategyConfig); break;
        case 'QuartersTheory': strategy = new QuartersTheoryStrategy(strategyConfig); break;
        case 'DynamicFee': strategy = new DynamicFeeStrategy(strategyConfig); break;
        case 'DynamicFeeVol': strategy = new DynamicFeeVolStrategy(strategyConfig); break;
        case 'Hybrid': strategy = new HybridStrategy(strategyConfig); break;
        case 'ThetaGammaOptimized': strategy = new ThetaGammaOptimizedStrategy(strategyConfig); break;
        default: console.error(`Unknown strategy: ${STRATEGY_NAME}`); return;
    }

    let provider;
    if (MODE === 'BACKTEST') {
        let historyPath = path.join(process.cwd(), 'data', 'enriched_market_history_long.json');

        if (process.env.CRASH_TEST === 'true') {
            console.log("🔥 CRASH TEST MODE ENABLED 🔥");
            historyPath = path.join(process.cwd(), 'data', 'enriched_market_history_crash.json');
        }

        const fallbackPath = path.join(process.cwd(), 'data', 'enriched_multi_asset_history.json');

        if (fs.existsSync(historyPath)) {
            console.log(`   📂 Loaded ${historyPath}`);
            const history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));

            // Create a generator that yields enriched data
            provider = {
                async next() {
                    if (history.length === 0) return { done: true };
                    const data = history.shift();
                    return {
                        price: data.price || data.eth_price,
                        btcPrice: data.btc_price,
                        ethBtcRatio: data.eth_btc_ratio,
                        ma200: data.ma200,
                        trend: data.trend,
                        whaleData: { ...data.whaleData, volatility: data.volatility }, // Merge volatility into whaleData for simplicity or pass separately
                        done: false,
                        timestamp: Date.now()
                    };
                }
            };
        } else if (fs.existsSync(fallbackPath)) {
            console.log(`   📂 Loaded ${fallbackPath}`);
            const history = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));

            provider = {
                async next() {
                    if (history.length === 0) return { done: true };
                    const data = history.shift();
                    return { price: data.price || data.eth_price, done: false, timestamp: Date.now() };
                }
            };
        } else {
            console.error("❌ No market history found in data/enriched_market_history.json or data/market_history.json");
            process.exit(1);
        }
    } else if (MODE === 'LIVE') {
        const poolAddress = strategyConfig.poolAddress || '0xC6962004f452bE9203591991D15f6b388e09E8D0'; // Default to known pool if not set
        provider = new LivePriceProvider(manager.client, poolAddress);
    } else {
        provider = new RandomPriceProvider();
    }

    if (!SILENT) console.log("👀 Monitoring Market...\n");

    const priceHistory = [];
    const HISTORY_SIZE = 50;
    let initialized = false;

    const processTick = async () => {
        try {
            const { price, btcPrice, ethBtcRatio, ma200, trend, whaleData, done, timestamp } = await provider.next();

            if (done) {
                // ... (existing done logic)
                if (priceHistory.length > 0) {
                    const lastPrice = priceHistory[priceHistory.length - 1];
                    const finalValue = portfolio.getTotalValue(lastPrice);
                    portfolio.performance.pnl = finalValue - portfolio.startCapital;
                    portfolio.performance.pnlPercent = (portfolio.performance.pnl / portfolio.startCapital) * 100;
                }

                if (!SILENT) {
                    console.log("\n🏁 Backtest Complete.");
                    console.log(`📊 Final Stats:`);
                    console.log(`   - Total Trades: ${portfolio.performance.totalTrades}`);
                    console.log(`   - PnL: $${portfolio.performance.pnl.toFixed(2)} (${portfolio.performance.pnlPercent.toFixed(2)}%)`);
                }
                return false;
            }

            if (!price || isNaN(price)) {
                console.warn("⚠️  Invalid price received. Skipping tick.");
                return true;
            }

            priceHistory.push(price);
            if (priceHistory.length > HISTORY_SIZE) priceHistory.shift();

            // ... (initialization logic)
            if (!initialized) {
                // ... (existing init logic)
                const ethAmount = 5000 / price;
                const usdcAmount = 5000;
                portfolio.tokens.ETH = ethAmount;
                portfolio.tokens.USDC = usdcAmount;
                portfolio.startCapital = 10000;

                let initialWidth = strategyConfig.baseWidth || strategyConfig.minWidth || 0.10;
                const { tickLower, tickUpper } = strategy.getRangeTicks(price, initialWidth);
                const pos = portfolio.addLiquidity(ethAmount, usdcAmount, tickLower, tickUpper);
                activePosition = { ...pos };
                initialized = true;
                if (MODE === 'LIVE') {
                    portfolio.logTrade('START', { initialCapital: portfolio.startCapital }, price, MODE);

                    // Start Whale Detector
                    if (!global.whaleDetector) {
                        global.whaleDetector = new WhaleDetector(manager.client, strategyConfig.poolAddress || '0xC6962004f452bE9203591991D15f6b388e09E8D0');
                        global.whaleDetector.start();
                    }

                    // Start Mempool Watcher
                    if (!global.mempoolWatcher) {
                        global.mempoolWatcher = new MempoolWatcher(manager.client, strategyConfig.poolAddress || '0xC6962004f452bE9203591991D15f6b388e09E8D0');
                        global.mempoolWatcher.start();
                    }
                }
                return true;
            }

            // Indicators
            const bbInput = { period: 20, stdDev: 2, values: priceHistory };
            const bbResult = BollingerBands.calculate(bbInput);
            const bb = bbResult.length > 0 ? {
                upper: bbResult[bbResult.length - 1].upper,
                lower: bbResult[bbResult.length - 1].lower,
                mean: bbResult[bbResult.length - 1].middle,
                bandwidth: (bbResult[bbResult.length - 1].upper - bbResult[bbResult.length - 1].lower) / bbResult[bbResult.length - 1].middle
            } : null;

            const rsiInput = { values: priceHistory, period: 14 };
            const rsiResult = RSI.calculate(rsiInput);
            const rsi = rsiResult.length > 0 ? rsiResult[rsiResult.length - 1] : null;

            const emaInput = { values: priceHistory, period: 20 };
            const emaResult = EMA.calculate(emaInput);
            const ema = emaResult.length > 0 ? emaResult[emaResult.length - 1] : null;

            const macdInput = { values: priceHistory, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, SimpleMAOscillator: false, SimpleMASignal: false };
            const macdResult = MACD.calculate(macdInput);
            const macd = macdResult.length > 0 ? macdResult[macdResult.length - 1] : null;

            // Trend Detection (Override if not provided)
            let activeTrend = trend || 'NEUTRAL';
            if (!trend && ema && rsi) {
                if (price > ema && rsi > 50) activeTrend = 'UP';
                else if (price < ema && rsi < 50) activeTrend = 'DOWN';
            }

            const indicators = { bb, rsi, ema, macd, whaleData, btcPrice, ethBtcRatio, ma200, trend: activeTrend, volatility: whaleData ? whaleData.volatility : 0 };

            const hodlEth = portfolio.startCapital / 3000;
            portfolio.hodlValue = hodlEth * price;

            // 🪝 BEFORE SWAP HOOKS - Measure, assess, protect
            const swapContext = {
                price,
                portfolio,
                indicators,
                position: activePosition,
                pool: 'ETH-USDC',
                poolKey: { pool: '0xC6962004f452bE9203591991D15f6b388e09E8D0', fee: 0.0005 },
                swapParams: { amountSpecified: 1000 } // Simplified
            };

            await hookManager.trigger('beforeSwap', swapContext);

            const analysis = await strategy.analyze(price, indicators, activePosition, portfolio);

            // Simulate Fee Hook
            const currentVolatility = swapContext.volatility?.realized || indicators.volatility || 0;
            const feeRate = swapContext.currentFee || analysis.suggestedFee || 0.0005;
            portfolio.accrueFees(price, currentVolatility, feeRate);

            // 🪝 AFTER SWAP HOOKS - Account, capture MEV, compound
            swapContext.currentPrice = price; // Post-swap price
            swapContext.balanceDelta = { amount0: () => 0, amount1: () => 0 }; // Simplified
            swapContext.gasUsed = 150000;

            await hookManager.trigger('afterSwap', swapContext);

            // Export Hook Statistics for Dashboard (Live Monitoring)
            try {
                const hookStats = {
                    timestamp: Date.now(),
                    volatility: volatilityHook.getStats ? volatilityHook.getStats() : {
                        regime: 'NORMAL',
                        longTerm: '0.00%',
                        measurementCount: 0
                    },
                    accounting: accountingHook.getStats ? accountingHook.getStats() : {
                        cumulativePnL: '0.00',
                        totalSwaps: 0,
                        avgPnLPerSwap: '0.00',
                        avgSlippageError: '0.00%',
                        avgFeeEstimationError: '0.00',
                        totalGasCost: 0
                    },
                    mev: mevProtectionHook.getStats ? mevProtectionHook.getStats() : {
                        protectedSwaps: 0,
                        protectionRate: '0%',
                        blockedAttacks: 0
                    },
                    dynamicFee: dynamicFeeHook.getStats ? dynamicFeeHook.getStats() : {
                        currentFeePct: '0.05%',
                        totalFeeChanges: 0,
                        avgFeePct: '0.05%'
                    }
                };

                const hookStatsPath = path.join(process.cwd(), 'data', 'hook_stats.json');
                fs.writeFileSync(hookStatsPath, JSON.stringify(hookStats, null, 2));
            } catch (e) {
                // Hook stats export failed - continue trading
            }

            // Auto-Compound Threshold Check
            const COMPOUND_THRESHOLD = strategyConfig.compoundThreshold || 5.0;
            const idleCapital = portfolio.tokens.USDC;
            if (idleCapital > COMPOUND_THRESHOLD && !analysis.shouldRebalance) {
                // Smart Compounding Logic
                // 1. Check if current range is healthy
                const isHealthy = activePosition && strategy.validateRange(activePosition, price, indicators);
                const trend = indicators.trend || 'NEUTRAL';

                if (isHealthy) {
                    // Scenario A: Healthy -> Inject Profit

                    if (trend === 'UP') {
                        // Bullish -> Asymmetric Injection (ETH)
                        // Range: [Current, Current + Width] (Sell ETH as it rises)
                        console.log(`✨ Smart Compounding: Asymmetric Injection (BULLISH) - Swapping to ETH`);
                        analysis.shouldRebalance = true;
                        analysis.reason = `AUTO_COMPOUND_ASYMM_BULL | Idle: $${idleCapital.toFixed(2)}`;
                        analysis.action = 'INJECT_ASYMMETRIC';

                        const currentTick = Math.floor(Math.log(price) / Math.log(1.0001));
                        const strategyWidth = 1000;

                        // Align to 60
                        const lower = Math.floor(currentTick / 60) * 60;
                        const upper = Math.floor((currentTick + strategyWidth) / 60) * 60;
                        analysis.newRange = { tickLower: lower, tickUpper: upper };

                    } else if (trend === 'DOWN') {
                        // Bearish -> Asymmetric Injection (USDC)
                        // Range: [Current - Width, Current] (Buy ETH as it falls)
                        console.log(`✨ Smart Compounding: Asymmetric Injection (BEARISH) - Keeping USDC`);
                        analysis.shouldRebalance = true;
                        analysis.reason = `AUTO_COMPOUND_ASYMM_BEAR | Idle: $${idleCapital.toFixed(2)}`;
                        analysis.action = 'INJECT_ASYMMETRIC';

                        const currentTick = Math.floor(Math.log(price) / Math.log(1.0001));
                        const strategyWidth = 1000;

                        const upper = Math.ceil(currentTick / 60) * 60;
                        const lower = Math.floor((currentTick - strategyWidth) / 60) * 60;
                        analysis.newRange = { tickLower: lower, tickUpper: upper };

                    } else {
                        // Neutral -> Balanced Injection
                        console.log(`✨ Smart Compounding: Injecting $${idleCapital.toFixed(2)} into existing position.`);
                        analysis.shouldRebalance = true;
                        analysis.reason = `AUTO_COMPOUND_INJECT | Idle: $${idleCapital.toFixed(2)}`;
                        analysis.action = 'INJECT'; // Custom flag
                        analysis.newRange = { tickLower: activePosition.tickLower, tickUpper: activePosition.tickUpper };
                    }
                } else {
                    // Scenario B: Unhealthy -> Full Rebalance (Expensive)
                    analysis.shouldRebalance = true;
                    analysis.reason = `AUTO_COMPOUND_FULL | Idle: $${idleCapital.toFixed(2)} | Range Unhealthy`;
                    analysis.action = 'REBALANCE';
                }
            }

            if (!SILENT && (MODE !== 'BACKTEST' || portfolio.performance.totalTrades > 0 || Math.random() < 0.05)) {
                const val = portfolio.getTotalValue(price);
                const pnl = val - portfolio.startCapital;
                const pnlPercent = (pnl / portfolio.startCapital) * 100;

                // console.log(`Price: $${price.toFixed(2)} | BB: ${indicators.bb ? (indicators.bb.bandwidth*100).toFixed(2) + '%' : 'N/A'} | RSI: ${indicators.rsi ? indicators.rsi.toFixed(1) : 'N/A'}`);
                // console.log(`Portfolio: $${val.toFixed(2)} | Fees: $${(portfolio.performance.feesCollected||0).toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}`);
            }

            // Execute Rebalance
            if (analysis.shouldRebalance) {
                if (!SILENT) console.log(`⚠️  REBALANCE SIGNAL: ${analysis.reason}`);
                portfolio.logTrade('REBALANCE_TRIGGER', { reason: analysis.reason, meta: analysis.meta }, price, MODE);

                try {
                    txManager.start(portfolio);

                    // 1. Unwind Liquidity (Only if Full Rebalance)
                    if (analysis.action !== 'INJECT' && analysis.action !== 'INJECT_ASYMMETRIC') {
                        // Unwind ALL positions
                        while (portfolio.positions.length > 0) {
                            const pos = portfolio.positions[0]; // Always take the first as we remove them
                            try {
                                const { eth, usdc } = portfolio.removeLiquidity(pos.tokenId, price);
                                if (!SILENT) console.log(`      - Unwound position ${pos.tokenId}. ETH: ${eth.toFixed(4)}, USDC: ${usdc.toFixed(2)}`);
                                portfolio.logTrade('REMOVE_LIQ', { ...pos, ethOut: eth, usdcOut: usdc }, price, MODE);
                            } catch (e) {
                                console.log(`⚠️ Unwind failed for ${pos.tokenId}: ${e.message}`);
                                portfolio.positions.shift(); // Force remove if failed to prevent infinite loop
                            }
                        }
                        activePosition = null; // Clear active position reference
                    }

                    // 🪝 Hook: On Rebalance (Profit Taking)
                    await hookManager.trigger('onRebalance', { portfolio, price });

                    // 2. Calculate Optimal Swap
                    let targetTickLower, targetTickUpper;

                    if ((analysis.action === 'INJECT' || analysis.action === 'INJECT_ASYMMETRIC') && analysis.newRange) {
                        targetTickLower = analysis.newRange.tickLower;
                        targetTickUpper = analysis.newRange.tickUpper;
                    } else {
                        // Full Rebalance
                        const range = analysis.newRange || strategy.getRangeTicks(price, 0.10, indicators);
                        targetTickLower = range.tickLower;
                        targetTickUpper = range.tickUpper;
                    }

                    // Swap Logic
                    const amount0Desired = portfolio.tokens.USDC;
                    const amount1Desired = portfolio.tokens.ETH;

                    // If INJECT_ASYMMETRIC, we force the swap direction
                    if (analysis.action === 'INJECT_ASYMMETRIC') {
                        if (indicators.trend === 'UP') {
                            // Bullish: Swap ALL USDC to ETH
                            if (amount0Desired > 0) {
                                const ethBought = portfolio.swap('USDC', amount0Desired, price);
                                console.log(`      - Asymmetric Swap: Sold ${amount0Desired.toFixed(2)} USDC for ${ethBought.toFixed(4)} ETH`);
                            }
                        } else if (indicators.trend === 'DOWN') {
                            // Bearish: Swap ALL ETH to USDC
                            if (amount1Desired > 0) {
                                const usdcBought = portfolio.swap('ETH', amount1Desired, price);
                                console.log(`      - Asymmetric Swap: Sold ${amount1Desired.toFixed(4)} ETH for ${usdcBought.toFixed(2)} USDC`);
                            }
                        }
                        // After forced swap, we just add liquidity with whatever we have
                    } else {
                        // Standard Balanced Swap (Optimal for Range)
                        const totalVal = portfolio.getTotalValue(price);
                        const sqrtPriceX96 = priceToSqrtRatioX96(price);
                        const sqrtRatioAX96 = TickMath.getSqrtRatioAtTick(targetTickLower);
                        const sqrtRatioBX96 = TickMath.getSqrtRatioAtTick(targetTickUpper);

                        // Calculate amounts for a hypothetical unit of liquidity
                        const mockLiquidity = JSBI.BigInt("1000000000000000000");
                        const amounts = SqrtPriceMath.getAmountsForLiquidity(
                            sqrtPriceX96,
                            sqrtRatioAX96,
                            sqrtRatioBX96,
                            mockLiquidity
                        );

                        const amount0Required = Number(amounts.amount0);
                        const amount1Required = Number(amounts.amount1);

                        const value0 = amount0Required * 1; // USDC Value
                        const value1 = amount1Required * price; // ETH Value in USDC
                        const totalReqValue = value0 + value1;

                        const targetRatio0 = value0 / totalReqValue; // % USDC needed

                        const currentRatio0 = portfolio.tokens.USDC / totalVal;

                        if (currentRatio0 > targetRatio0) {
                            // Too much USDC, sell some for ETH
                            const surplusUSDC = (currentRatio0 - targetRatio0) * totalVal;
                            if (surplusUSDC > 1) {
                                const ethBought = portfolio.swap('USDC', surplusUSDC, price);
                                if (!SILENT) console.log(`      - Swapped ${surplusUSDC.toFixed(2)} USDC for ${ethBought.toFixed(4)} ETH`);
                            }
                        } else {
                            // Too much ETH, sell some for USDC
                            const surplusETHValue = (targetRatio0 - currentRatio0) * totalVal; // Value of ETH to sell
                            const surplusETH = surplusETHValue / price;
                            if (surplusETH > 0.001) {
                                const usdcBought = portfolio.swap('ETH', surplusETH, price);
                                if (!SILENT) console.log(`      - Swapped ${surplusETH.toFixed(4)} ETH for ${usdcBought.toFixed(2)} USDC`);
                            }
                        }
                    }

                    // 3. Add Liquidity
                    const pos = portfolio.addLiquidity(portfolio.tokens.ETH, portfolio.tokens.USDC, targetTickLower, targetTickUpper);
                    if (!SILENT) console.log(`   ✅ Liquidity Added: [${targetTickLower}, ${targetTickUpper}] | ${pos.amount0.toFixed(4)} ETH + ${pos.amount1.toFixed(2)} USDC`);

                    activePosition = pos; // Update active position
                    portfolio.logTrade('ADD_LIQ', pos, price, MODE);
                    txManager.complete();

                } catch (e) {
                    console.error(`❌ Rebalance Failed: ${e.message}`);
                    txManager.fail();
                }
            }


            return true;
        } catch (e) {
            console.error("Tick Error:", e);
            return true;
        }
    };

    while (await processTick()) { }

    // Save Run History on Exit
    const saveRunHistory = () => {
        const historyPath = process.env.HISTORY_FILE || path.join(process.cwd(), 'data', 'run_history.json');
        let history = [];
        if (fs.existsSync(historyPath)) {
            try { history = JSON.parse(fs.readFileSync(historyPath, 'utf8')); } catch (e) { }
        }

        const runData = {
            id: `run_${Date.now()}`,
            timestamp: new Date().toISOString(),
            strategy: strategyConfig.name,
            config: strategyConfig,
            pnl: portfolio.performance.pnl,
            pnlPercent: portfolio.performance.pnlPercent,
            trades: portfolio.performance.totalTrades,
            duration: ((Date.now() - (portfolio.startTime || Date.now())) / 1000).toFixed(0) + 's'
        };

        history.push(runData);
        fs.writeFileSync(historyPath, JSON.stringify(history, null, 2));
        console.log(`\n💾 Run History Saved: ${runData.id}`);
    };

    saveRunHistory();

    // Save portfolio state for persistence (live trading only)
    if (MODE === 'LIVE') {
        stateManager.saveState(portfolio);
    }

    return portfolio.performance;
}

// Run if main module
if (process.argv[1] === import.meta.url.replace('file://', '')) {
    runBot();
}
