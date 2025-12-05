import fs from 'fs';
import path from 'path';

/**
 * Portfolio State Manager - Persists portfolio state across bot restarts
 */
export class PortfolioStateManager {
    constructor(stateFilePath = 'data/portfolio_state.json') {
        this.stateFilePath = path.resolve(stateFilePath);
    }

    /**
     * Save current portfolio state to disk
     */
    saveState(portfolio) {
        const state = {
            timestamp: new Date().toISOString(),
            startCapital: portfolio.startCapital,
            currentValue: portfolio.getCurrentValue(),
            tokens: { ...portfolio.tokens },
            positions: portfolio.positions ? [...portfolio.positions] : [],
            performance: {
                totalTrades: portfolio.totalTrades || 0,
                pnl: portfolio.getCurrentValue() - portfolio.startCapital,
                pnlPercent: ((portfolio.getCurrentValue() - portfolio.startCapital) / portfolio.startCapital) * 100
            },
            feesCollected: portfolio.feesCollected || 0,
            hodlValue: portfolio.hodlValue || portfolio.startCapital,
            lastUpdate: Date.now()
        };

        // Create backup of previous state
        if (fs.existsSync(this.stateFilePath)) {
            const backupPath = `${this.stateFilePath}.backup`;
            fs.copyFileSync(this.stateFilePath, backupPath);
        }

        fs.writeFileSync(this.stateFilePath, JSON.stringify(state, null, 2));
        console.log(`💾 Portfolio state saved: $${state.currentValue.toFixed(2)} (PnL: ${state.performance.pnlPercent.toFixed(2)}%)`);

        return state;
    }

    /**
     * Load portfolio state from disk
     */
    loadState() {
        if (!fs.existsSync(this.stateFilePath)) {
            console.log('📝 No previous state found - starting fresh');
            return null;
        }

        try {
            const state = JSON.parse(fs.readFileSync(this.stateFilePath, 'utf8'));

            // Check if state is stale (older than 7 days)
            const stateAge = Date.now() - state.lastUpdate;
            const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

            if (stateAge > maxAge) {
                console.log(`⚠️  State is ${Math.floor(stateAge / (24 * 60 * 60 * 1000))} days old - resetting`);
                return null;
            }

            console.log(`📥 Loaded portfolio state from ${new Date(state.timestamp).toLocaleString()}`);
            console.log(`   Value: $${state.currentValue.toFixed(2)} | PnL: ${state.performance.pnlPercent.toFixed(2)}%`);

            return state;
        } catch (error) {
            console.error('❌ Failed to load state:', error.message);
            return null;
        }
    }

    /**
     * Restore portfolio from saved state
     */
    restorePortfolio(portfolio, state) {
        if (!state) return false;

        try {
            portfolio.startCapital = state.startCapital;
            portfolio.tokens = { ...state.tokens };
            portfolio.positions = state.positions ? [...state.positions] : [];
            portfolio.totalTrades = state.performance.totalTrades;
            portfolio.feesCollected = state.feesCollected;
            portfolio.hodlValue = state.hodlValue;

            console.log('✅ Portfolio restored from saved state');
            return true;
        } catch (error) {
            console.error('❌ Failed to restore portfolio:', error.message);
            return false;
        }
    }

    /**
     * Reset state (start fresh)
     */
    resetState() {
        if (fs.existsSync(this.stateFilePath)) {
            const backupPath = `${this.stateFilePath}.reset_${Date.now()}`;
            fs.renameSync(this.stateFilePath, backupPath);
            console.log(`🔄 State reset - backup saved to ${path.basename(backupPath)}`);
        }
    }

    /**
     * Get state summary
     */
    getStateSummary() {
        const state = this.loadState();
        if (!state) return null;

        return {
            age: Math.floor((Date.now() - state.lastUpdate) / 1000), // seconds
            value: state.currentValue,
            pnl: state.performance.pnl,
            pnlPercent: state.performance.pnlPercent,
            trades: state.performance.totalTrades,
            lastUpdate: new Date(state.timestamp).toLocaleString()
        };
    }
}

export default PortfolioStateManager;
