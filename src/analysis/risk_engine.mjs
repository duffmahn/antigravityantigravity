// Aave V3 Risk Parameters (Arbitrum)
// Source: Aave Docs / App
const ASSETS = {
    WETH: {
        symbol: 'WETH',
        ltv: 0.80,                // 80% Max LTV
        liquidationThreshold: 0.825, // 82.5% Liquidation Threshold
        liquidationPenalty: 0.05   // 5% Penalty
    },
    USDC: {
        symbol: 'USDC',
        ltv: 0.75,
        liquidationThreshold: 0.78,
        liquidationPenalty: 0.05
    }
};

/**
 * Calculates Aave Health Factor
 * HF = (Total Collateral ETH * Liquidation Threshold) / Total Debt ETH
 */
export function calculateHealthFactor(collateralValue, debtValue, threshold) {
    if (debtValue === 0) return Infinity;
    return (collateralValue * threshold) / debtValue;
}

/**
 * Calculates Liquidation Price for Collateral
 * Price where HF = 1.0
 * 1.0 = (CollateralAmount * Price * LT) / DebtValue
 * DebtValue / LT = CollateralAmount * Price
 * Price = DebtValue / (CollateralAmount * LT)
 */
export function calculateLiquidationPrice(collateralAmount, debtValue, threshold) {
    if (collateralAmount === 0 || threshold === 0) return 0;
    return debtValue / (collateralAmount * threshold);
}

/**
 * Simulates a Looped Position (e.g. Long ETH)
 * 1. Supply ETH
 * 2. Borrow USDC
 * 3. Swap USDC -> ETH
 * 4. Supply ETH
 * ... repeat
 */
export function simulateLooping(initialCollateral, leverage, assetPrice) {
    console.log(`\n🧮 Simulating ${leverage}x Leverage on ETH (Price: $${assetPrice})`);

    // Leverage 2x means Total Assets = 2 * Initial
    // Total Debt = Total Assets - Initial

    const totalCollateral = initialCollateral * leverage;
    const totalDebtUSD = (totalCollateral - initialCollateral) * assetPrice;

    const asset = ASSETS.WETH;

    // HF Calculation
    // Collateral Value = Total Collateral * Price
    // Debt Value = Total Debt
    const collateralValue = totalCollateral * assetPrice;
    const hf = calculateHealthFactor(collateralValue, totalDebtUSD, asset.liquidationThreshold);

    // Liquidation Price
    // At what ETH price does HF = 1.0?
    // 1.0 = (TotalCollateral * Price * LT) / TotalDebt
    // Price = TotalDebt / (TotalCollateral * LT)
    const liqPrice = calculateLiquidationPrice(totalCollateral, totalDebtUSD, asset.liquidationThreshold);
    const dropRequired = ((assetPrice - liqPrice) / assetPrice) * 100;

    console.log(`   - Total Collateral: ${totalCollateral.toFixed(2)} ETH ($${collateralValue.toFixed(2)})`);
    console.log(`   - Total Debt: $${totalDebtUSD.toFixed(2)} USDC`);
    console.log(`   - Health Factor: ${hf.toFixed(2)} ${hf < 1.1 ? '⚠️ DANGER' : hf < 1.5 ? '⚠️ RISKY' : '✅ SAFE'}`);
    console.log(`   - Liquidation Price: $${liqPrice.toFixed(2)} (-${dropRequired.toFixed(1)}%)`);

    return { hf, liqPrice };
}

/**
 * Calculates Uniswap V3 Greeks (Simplified)
 * @param {number} P - Current Price
 * @param {number} Pl - Lower Price of Range
 * @param {number} Pu - Upper Price of Range
 * @param {number} L - Liquidity Amount
 * @param {number} Vol - Daily Volatility (e.g., 0.05 for 5%)
 */
export function calculateLiquidityGreeks(P, Pl, Pu, L, Vol) {
    // 1. Delta: Exposure to ETH price movement
    // For a full range position, Delta is 1 (holding ETH).
    // For concentrated, it varies.
    // Simplified: Delta ~ (1 - sqrt(Pl/P)) if P < Pu
    // This is a rough approximation for the "Effective Delta" of the LP token value.
    const delta = (P > Pl && P < Pu) ? (1 - Math.sqrt(Pl / P)) : 0;

    // 2. Gamma: Acceleration of IL
    // Highest when range is tight.
    // Gamma ~ L / (P * sqrt(P))
    const gamma = (P > Pl && P < Pu) ? L / (P * Math.sqrt(P)) : 0;

    // 3. Theta: Fee Earnings (Time Value)
    // In Uniswap, Theta is the fees you earn.
    // It is proportional to Gamma * Volatility^2 (Black-Scholes analogy)
    // Theta ~ 0.5 * Gamma * (P * Vol)^2
    // This represents the "Rent" you collect for taking the Gamma risk.
    const theta = 0.5 * gamma * Math.pow(P * Vol, 2);

    console.log(`\n🏛️  Liquidity Greeks (Range: $${Pl} - $${Pu})`);
    console.log(`   - Price: $${P}`);
    console.log(`   - Delta: ${delta.toFixed(4)} (Long Exposure)`);
    console.log(`   - Gamma: ${gamma.toFixed(4)} (IL Risk)`);
    console.log(`   - Theta: $${theta.toFixed(4)} / day (Est. Fees)`);

    return { delta, gamma, theta };
}

// Demo Run
if (process.argv[1].endsWith('risk_engine.mjs')) {
    const ETH_PRICE = 3000;
    const INITIAL_ETH = 10;

    console.log("--- RISK ENGINE DEMO ---");
    simulateLooping(INITIAL_ETH, 1.5, ETH_PRICE); // 1.5x

    console.log("\n--- GREEKS DEMO ---");
    // Wide Range (+/- 50%)
    calculateLiquidityGreeks(3000, 1500, 4500, 1000, 0.05);

    // Narrow Range (+/- 10%)
    calculateLiquidityGreeks(3000, 2700, 3300, 5000, 0.05); // Higher L for same capital
}
