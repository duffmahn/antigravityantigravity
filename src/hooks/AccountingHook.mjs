/**
 * AccountingHook
 * 
 * Comprehensive PnL accounting for all pool operations
 * 
 * Features:
 * - Pre-swap portfolio snapshots
 * - Post-swap PnL calculation
 * - Fee tracking (estimated vs actual)
 * - Slippage tracking (expected vs actual)
 * - Gas cost accounting
 * - Cumulative PnL over time
 */
export class AccountingHook {
    constructor(config = {}) {
        this.name = 'AccountingHook';

        // Active swap contexts (before -> after tracking)
        this.swapContexts = new Map();

        // Accounting ledger
        this.ledger = [];
        this.maxLedgerSize = 1000;

        // Statistics
        this.stats = {
            totalSwaps: 0,
            totalFeesEstimated: 0,
            totalFeesActual: 0,
            totalGasCost: 0,
            totalSlippageExpected: 0,
            totalSlippageActual: 0,
            cumulativePnL: 0,
            avgSlippageError: 0
        };

        // ETH price for gas calculations
        this.ethPriceUSD = 3500;

        console.log('🪝 Accounting Hook initialized');
    }

    /**
     * Before Swap Hook - Take portfolio snapshot and estimate costs
     */
    async beforeSwap(context) {
        const { poolKey, swapParams, price, portfolio } = context;
        const swapId = this.generateSwapId(context);

        // ═══════════════════════════════════════════════════════════
        // STEP 1: PORTFOLIO SNAPSHOT
        // ═══════════════════════════════════════════════════════════

        const portfolioSnapshot = {
            timestamp: Date.now(),
            price: price,
            totalValue: portfolio?.getTotalValue(price) || 0,
            ...this.getTokenBalances(portfolio)
        };

        // ═══════════════════════════════════════════════════════════
        // STEP 2: COST ESTIMATION
        // ═══════════════════════════════════════════════════════════

        const swapSize = Math.abs(swapParams?.amountSpecified || 0);
        const feeTier = poolKey?.fee || 0.0005;

        const estimatedFee = swapSize * feeTier;
        const estimatedGasUnits = 150000;
        const gasPrice = await this.estimateGasPrice();
        const estimatedGasCost = (estimatedGasUnits * gasPrice) / 1e9 * this.ethPriceUSD;

        // ═══════════════════════════════════════════════════════════
        // STEP 3: SLIPPAGE ESTIMATION
        // ═══════════════════════════════════════════════════════════

        const liquidity = context.liquidity || 1000000; // Default 1M
        const expectedPriceImpact = (swapSize / liquidity) * 0.5; // Simplified
        const expectedSlippage = Math.abs(expectedPriceImpact / price);

        // ═══════════════════════════════════════════════════════════
        // STEP 4: STORE CONTEXT
        // ═══════════════════════════════════════════════════════════

        const swapContext = {
            swapId,
            preSwap: {
                snapshot: portfolioSnapshot,
                estimates: {
                    fee: estimatedFee,
                    gasCost: estimatedGasCost,
                    slippage: expectedSlippage,
                    totalCost: estimatedFee + estimatedGasCost
                }
            },
            swapParams: {
                size: swapSize,
                feeTier: feeTier
            }
        };

        this.swapContexts.set(swapId, swapContext);

        // Add to main context for other hooks
        context.accounting = swapContext.preSwap;

        console.log(`💰 Pre-swap: Estimated cost $${swapContext.preSwap.estimates.totalCost.toFixed(2)}`);
    }

    /**
     * After Swap Hook - Calculate actual PnL and record to ledger
     */
    async afterSwap(context) {
        const swapId = this.generateSwapId(context);
        const swapContext = this.swapContexts.get(swapId);

        if (!swapContext) {
            console.warn('⚠️  No pre-swap context found for accounting');
            return;
        }

        const { price, portfolio, balanceDelta, gasUsed } = context;

        // ═══════════════════════════════════════════════════════════
        // STEP 1: POST-SWAP SNAPSHOT
        // ═══════════════════════════════════════════════════════════

        const postSnapshot = {
            timestamp: Date.now(),
            price: price,
            totalValue: portfolio?.getTotalValue(price) || 0,
            ...this.getTokenBalances(portfolio)
        };

        // ═══════════════════════════════════════════════════════════
        // STEP 2: CALCULATE ACTUAL COSTS
        // ═══════════════════════════════════════════════════════════

        const preSnap = swapContext.preSwap.snapshot;
        const estimates = swapContext.preSwap.estimates;

        // Actual fee (simplified - from balance delta)
        const actualFee = Math.abs(balanceDelta?.amount0?.() || 0) * swapContext.swapParams.feeTier;

        // Actual gas cost
        const actualGasUsed = gasUsed || 150000;
        const actualGasCost = (actualGasUsed * await this.estimateGasPrice()) / 1e9 * this.ethPriceUSD;

        // Total actual cost
        const totalActualCost = actualFee + actualGasCost;

        // ═══════════════════════════════════════════════════════════
        // STEP 3: CALCULATE SLIPPAGE
        // ═══════════════════════════════════════════════════════════

        const priceDiff = Math.abs(price - preSnap.price);
        const actualSlippage = priceDiff / preSnap.price;

        // ═══════════════════════════════════════════════════════════
        // STEP 4: CALCULATE PnL
        // ═══════════════════════════════════════════════════════════

        const portfolioChange = postSnapshot.totalValue - preSnap.totalValue;
        const grossPnL = portfolioChange;
        const netPnL = portfolioChange - totalActualCost;

        // ═══════════════════════════════════════════════════════════
        // STEP 5: CREATE LEDGER ENTRY
        // ═══════════════════════════════════════════════════════════

        const ledgerEntry = {
            swapId,
            timestamp: Date.now(),
            preSwap: preSnap,
            postSwap: postSnapshot,
            costs: {
                estimated: {
                    fee: estimates.fee,
                    gas: estimates.gasCost,
                    total: estimates.totalCost
                },
                actual: {
                    fee: actualFee,
                    gas: actualGasCost,
                    total: totalActualCost
                },
                variance: {
                    fee: actualFee - estimates.fee,
                    gas: actualGasCost - estimates.gasCost,
                    total: totalActualCost - estimates.totalCost
                }
            },
            slippage: {
                expected: estimates.slippage,
                actual: actualSlippage,
                variance: actualSlippage - estimates.slippage
            },
            pnl: {
                gross: grossPnL,
                net: netPnL,
                percentage: (netPnL / preSnap.totalValue) * 100
            }
        };

        // ═══════════════════════════════════════════════════════════
        // STEP 6: UPDATE STATISTICS
        // ═══════════════════════════════════════════════════════════

        this.stats.totalSwaps++;
        this.stats.totalFeesEstimated += estimates.fee;
        this.stats.totalFeesActual += actualFee;
        this.stats.totalGasCost += actualGasCost;
        this.stats.totalSlippageExpected += estimates.slippage;
        this.stats.totalSlippageActual += actualSlippage;
        this.stats.cumulativePnL += netPnL;

        // Calculate average slippage estimation error
        const slippageError = Math.abs(ledgerEntry.slippage.variance);
        this.stats.avgSlippageError = (
            (this.stats.avgSlippageError * (this.stats.totalSwaps - 1) + slippageError)
            / this.stats.totalSwaps
        );

        // ═══════════════════════════════════════════════════════════
        // STEP 7: RECORD TO LEDGER
        // ═══════════════════════════════════════════════════════════

        this.ledger.push(ledgerEntry);
        if (this.ledger.length > this.maxLedgerSize) {
            this.ledger.shift();
        }

        // ═══════════════════════════════════════════════════════════
        // STEP 8: LOG RESULTS
        // ═══════════════════════════════════════════════════════════

        console.log(`\n📊 Post-swap accounting:`);
        console.log(`   Net PnL: ${netPnL >= 0 ? '+' : ''}$${netPnL.toFixed(2)} (${ledgerEntry.pnl.percentage.toFixed(2)}%)`);
        console.log(`   Slippage: ${(actualSlippage * 100).toFixed(3)}% (est: ${(estimates.slippage * 100).toFixed(3)}%)`);
        console.log(`   Costs: $${totalActualCost.toFixed(2)} (est: $${estimates.totalCost.toFixed(2)})`);

        // Add to context
        context.accountingResult = ledgerEntry;

        // Cleanup
        this.swapContexts.delete(swapId);
    }

    /**
     * Generate unique swap ID
     */
    generateSwapId(context) {
        const { poolKey, sender } = context;
        const pool = poolKey?.pool || 'unknown';
        const addr = sender || 'unknown';
        const timestamp = Date.now();
        return `${pool}-${addr}-${timestamp}`;
    }

    /**
     * Get token balances from portfolio
     */
    getTokenBalances(portfolio) {
        if (!portfolio?.tokens) {
            return { token0: 0, token1: 0 };
        }

        return {
            token0: portfolio.tokens.USDC || 0,
            token1: portfolio.tokens.ETH || 0
        };
    }

    /**
     * Estimate gas price
     */
    async estimateGasPrice() {
        // Simplified - in production, query from RPC
        return 1000000000; // 1 gwei
    }

    /**
     * Get recent ledger entries
     */
    getRecentEntries(count = 10) {
        return this.ledger.slice(-count);
    }

    /**
     * Get statistics
     */
    getStats() {
        const avgFeeEstError = this.stats.totalSwaps > 0
            ? (this.stats.totalFeesActual - this.stats.totalFeesEstimated) / this.stats.totalSwaps
            : 0;

        return {
            ...this.stats,
            avgFeeEstimationError: avgFeeEstError.toFixed(2),
            avgSlippageError: (this.stats.avgSlippageError * 100).toFixed(3) + '%',
            cumulativePnL: this.stats.cumulativePnL.toFixed(2),
            avgPnLPerSwap: this.stats.totalSwaps > 0
                ? (this.stats.cumulativePnL / this.stats.totalSwaps).toFixed(2)
                : '0.00'
        };
    }

    /**
     * Log summary
     */
    logSummary() {
        const stats = this.getStats();

        console.log('\n📊 Accounting Hook Summary:');
        console.log(`   Total Swaps: ${stats.totalSwaps}`);
        console.log(`   Cumulative PnL: $${stats.cumulativePnL}`);
        console.log(`   Avg PnL/Swap: $${stats.avgPnLPerSwap}`);
        console.log(`   Total Fees Paid: $${stats.totalFeesActual.toFixed(2)}`);
        console.log(`   Total Gas Cost: $${stats.totalGasCost.toFixed(2)}`);
        console.log(`   Avg Slippage Error: ${stats.avgSlippageError}`);
    }
}
