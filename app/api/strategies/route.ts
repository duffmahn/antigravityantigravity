import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const DATA_FILE = path.join(process.cwd(), 'data', 'active_strategies.json');

// Mock Price Fetcher (Replace with Real Oracle/API in Prod)
async function getEthPrice() {
    // Simulate price movement for demo
    // Base $3000. Random walk +/- 5%
    const base = 3000;
    const variance = (Math.random() * 0.1) - 0.05; // -5% to +5%
    return base * (1 + variance);
}

export async function GET() {
    try {
        const fileData = await fs.readFile(DATA_FILE, 'utf-8');
        const strategies = JSON.parse(fileData);

        const ethPrice = await getEthPrice();
        const usdcPrice = 1.0;

        const enrichedStrategies = strategies.map((s: any) => {
            let currentEquity = 0;
            let debtValue = 0;
            let collateralValue = 0;
            let lpValue = 0;

            // Calculate Values based on Current Price
            if (s.positions.collateral.asset === 'USDC') {
                collateralValue = s.positions.collateral.amount * usdcPrice;
            } else {
                collateralValue = s.positions.collateral.amount * ethPrice;
            }

            if (s.positions.debt.asset === 'WETH') {
                debtValue = s.positions.debt.amount * ethPrice;
            } else {
                debtValue = s.positions.debt.amount * usdcPrice;
            }

            // Simplified LP Valuation (XYK Model approximation)
            // Value = 2 * sqrt(amount0 * amount1 * price) ... roughly
            // Better: Just assume 50/50 split rebalanced to current price
            // LP Value = (amount0 * price) + (amount1 * price)
            // But amounts change with IL.
            // Let's use the "Hold Value" - IL estimate.
            // IL for 5% move is tiny (<0.1%). Let's ignore IL for this simple dashboard demo 
            // and just sum the current value of the initial tokens (Hold Value).
            // In a real app, we'd query the NonfungiblePositionManager for exact amounts.

            const lpAsset0Value = s.positions.lp.amount0 * (s.positions.lp.asset0 === 'WETH' ? ethPrice : usdcPrice);
            const lpAsset1Value = s.positions.lp.amount1 * (s.positions.lp.asset1 === 'WETH' ? ethPrice : usdcPrice);
            lpValue = lpAsset0Value + lpAsset1Value;

            currentEquity = collateralValue + lpValue - debtValue;
            const pnl = currentEquity - s.initial_capital_usd;
            const pnlPercent = (pnl / s.initial_capital_usd) * 100;

            // Health Factor Estimate
            // HF = (Collateral * Threshold) / Debt
            // Thresholds: ETH=0.82, USDC=0.85 (approx)
            const threshold = s.positions.collateral.asset === 'USDC' ? 0.85 : 0.82;
            const healthFactor = debtValue > 0 ? (collateralValue * threshold) / debtValue : 999;

            return {
                ...s,
                metrics: {
                    current_equity: currentEquity,
                    pnl_usd: pnl,
                    pnl_percent: pnlPercent,
                    health_factor: healthFactor,
                    eth_price_ref: ethPrice
                }
            };
        });

        return NextResponse.json(enrichedStrategies);
    } catch (error) {
        console.error("Failed to fetch strategies:", error);
        return NextResponse.json({ error: 'Failed to load strategies' }, { status: 500 });
    }
}
