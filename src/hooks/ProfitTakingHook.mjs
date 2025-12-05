export class ProfitTakingHook {
    constructor(config = {}) {
        this.name = 'ProfitTakingHook';
        this.compoundRatio = config.compoundRatio || 0.5; // 50% Reinvest, 50% Take Profit
        this.profitThreshold = config.profitThreshold || 10; // Min profit $ to trigger skim
    }

    async onRebalance(context) {
        const { portfolio, price } = context;

        // 1. Calculate Total Value (Liquidity is already unwound, so it's all in tokens)
        const currentVal = portfolio.getTotalValue(price);

        // 2. Calculate Profit (Realized PnL + Fees)
        // We need a baseline to know what is "profit". 
        // Simple approach: Profit = CurrentValue - HighWaterMark (or StartCapital if HWM not tracked)
        // For now, let's use: Profit = CurrentValue - StartCapital - Reserve

        const securedReserve = portfolio.reserve || 0;
        const profit = currentVal - portfolio.startCapital;

        if (profit > this.profitThreshold) {
            const takeProfitAmount = profit * (1 - this.compoundRatio);

            if (takeProfitAmount > 0) {
                // Move to Reserve
                if (portfolio.tokens.USDC >= takeProfitAmount) {
                    portfolio.tokens.USDC -= takeProfitAmount;
                    portfolio.reserve = (portfolio.reserve || 0) + takeProfitAmount;

                    console.log(`💰 Take Profit: Secured $${takeProfitAmount.toFixed(2)} (Total Reserve: $${portfolio.reserve.toFixed(2)})`);

                    // Update StartCapital? 
                    // If we remove funds to reserve, they are no longer "active capital".
                    // So PnL calculation (Current - Start) would drop.
                    // We should treat Reserve as "paid out".
                    // Or we keep StartCapital constant and Reserve counts towards Total Equity?
                    // Let's keep StartCapital constant. PnL = (Active + Reserve) - Start.
                } else {
                    console.warn("⚠️ Insufficient USDC to take profit (Asset mismatch?)");
                }
            }
        }
    }
}
