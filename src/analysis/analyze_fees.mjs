import fs from 'fs';
import path from 'path';

/**
 * Analyze fee revenue vs impermanent loss
 * Uses real volume data from fee_revenue.json
 */
function analyzeFeeVsIL() {
    console.log('📊 Fee Revenue vs Impermanent Loss Analysis\n');

    // Load real fee data
    const feeDataPath = path.join(process.cwd(), 'data', 'fee_revenue.json');
    if (!fs.existsSync(feeDataPath)) {
        console.error('❌ Run calculate_fees.mjs first to generate fee data');
        return;
    }

    const feeData = JSON.parse(fs.readFileSync(feeDataPath, 'utf8'));

    // Extract metrics
    const { volume, fees, period } = feeData;
    const volumePerDay = volume.totalUSD / period.days;
    const feesPerDay = fees.totalUSD / period.days;

    console.log('🔍 Real Pool Metrics (from fork):');
    console.log(`   Daily Volume: $${volumePerDay.toLocaleString(undefined, { maximumFractionDigits: 0 })}`);
    console.log(`   Daily Fees: $${feesPerDay.toLocaleString(undefined, { maximumFractionDigits: 2 })}`);
    console.log(`   Total Pool Liquidity: $${(Number(feeData.liquidity.total) / 1e18 * 3181).toLocaleString(undefined, { maximumFractionDigits: 0 })}\n`);

    // Simulate different liquidity amounts
    const liquidityAmounts = [10000, 50000, 100000, 500000];
    const totalPoolLiquidity = Number(feeData.liquidity.total);

    console.log('💰 Fee Revenue Projections:\n');
    console.log('Liquidity | Pool Share | Daily Fees | Monthly Fees | APY');
    console.log('----------|------------|------------|--------------|-----');

    const results = [];

    for (const myLiquidity of liquidityAmounts) {
        const poolShare = myLiquidity / (totalPoolLiquidity / 1e18 * 3181); // Convert to USD
        const dailyFees = feesPerDay * poolShare;
        const monthlyFees = dailyFees * 30;
        const annualFees = dailyFees * 365;
        const apy = (annualFees / myLiquidity) * 100;

        console.log(
            `$${(myLiquidity / 1000).toFixed(0)}k`.padEnd(10) + '|' +
            `${(poolShare * 100).toFixed(4)}%`.padEnd(12) + '|' +
            `$${dailyFees.toFixed(2)}`.padEnd(12) + '|' +
            `$${monthlyFees.toFixed(2)}`.padEnd(14) + '|' +
            `${apy.toFixed(2)}%`
        );

        results.push({
            liquidity: myLiquidity,
            poolShare,
            dailyFees,
            monthlyFees,
            apy
        });
    }

    console.log('\n📉 Impermanent Loss Scenarios:\n');

    // IL calculation for different price moves
    const priceChanges = [0.05, 0.10, 0.20, 0.50]; // 5%, 10%, 20%, 50%

    console.log('Price Change | IL % | IL ($10k) | Break-even Days');
    console.log('-------------|------|-----------|----------------');

    for (const priceChange of priceChanges) {
        // IL formula: IL = 2 * sqrt(priceRatio) / (1 + priceRatio) - 1
        const priceRatio = 1 + priceChange;
        const il = 2 * Math.sqrt(priceRatio) / (1 + priceRatio) - 1;
        const ilPercent = Math.abs(il) * 100;
        const ilDollars = 10000 * Math.abs(il);

        // Days to break even with fees (using $10k liquidity)
        const dailyFeesFor10k = results[0].dailyFees;
        const breakEvenDays = ilDollars / dailyFeesFor10k;

        console.log(
            `${(priceChange * 100).toFixed(0)}%`.padEnd(13) + '|' +
            `${ilPercent.toFixed(2)}%`.padEnd(6) + '|' +
            `$${ilDollars.toFixed(2)}`.padEnd(11) + '|' +
            `${breakEvenDays.toFixed(1)} days`
        );
    }

    console.log('\n💡 Key Insights:');
    console.log(`   • With $10k liquidity, you earn ~$${results[0].dailyFees.toFixed(2)}/day in fees`);
    console.log(`   • A 10% price move causes ~$${(10000 * 0.0049).toFixed(2)} IL`);
    console.log(`   • You need ~${(10000 * 0.0049 / results[0].dailyFees).toFixed(0)} days of fees to offset 10% IL`);
    console.log(`   • Higher liquidity = higher absolute fees but same APY\n`);

    // Save analysis
    const analysis = {
        poolMetrics: { volumePerDay, feesPerDay },
        projections: results,
        impermanentLoss: priceChanges.map((pc, i) => ({
            priceChange: pc,
            ilPercent: Math.abs(2 * Math.sqrt(1 + pc) / (2 + pc) - 1) * 100
        }))
    };

    const outputPath = path.join(process.cwd(), 'data', 'fee_analysis.json');
    fs.writeFileSync(outputPath, JSON.stringify(analysis, null, 2));
    console.log(`✅ Saved analysis to ${outputPath}\n`);
}

analyzeFeeVsIL();
