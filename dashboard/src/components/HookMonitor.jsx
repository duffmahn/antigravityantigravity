import React, { useEffect, useState } from 'react';
import { Activity, DollarSign, Shield, Zap, TrendingUp, Clock } from 'lucide-react';

const HookMonitor = () => {
    const [hookStats, setHookStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const res = await fetch('http://localhost:3001/api/hook-stats');
                const data = await res.json();
                setHookStats(data);
                setLoading(false);
            } catch (e) {
                // Hooks stats not available yet
                setLoading(false);
            }
        };

        fetchStats();
        const interval = setInterval(fetchStats, 5000); // Update every 5s
        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return (
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h2 className="text-xl font-bold text-white mb-4">🪝 Hook System Monitor</h2>
                <p className="text-gray-400">Loading hook statistics...</p>
            </div>
        );
    }

    if (!hookStats) {
        return (
            <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h2 className="text-xl font-bold text-white mb-4">🪝 Hook System Monitor</h2>
                <p className="text-gray-400">Hooks active - stats will appear after first trade cycle</p>
                <p className="text-sm text-gray-500 mt-2">Hooks are integrated and running in background</p>
            </div>
        );
    }

    const { volatility, accounting, mev, dynamicFee } = hookStats;

    return (
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-white">🪝 Hook System Monitor</h2>
                <span className="text-xs text-gray-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Live
                </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Volatility Hook */}
                <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-700">
                    <div className="flex items-center gap-2 mb-2">
                        <Activity className="w-4 h-4 text-purple-400" />
                        <span className="text-xs text-gray-400">Volatility</span>
                    </div>
                    <div className="text-2xl font-bold text-white mb-1">
                        {volatility?.regime || 'NORMAL'}
                    </div>
                    <div className="text-xs text-gray-500">
                        {volatility?.longTerm || '0.00%'}
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                        {volatility?.measurementCount || 0} measurements
                    </div>
                </div>

                {/* Accounting Hook */}
                <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-700">
                    <div className="flex items-center gap-2 mb-2">
                        <DollarSign className="w-4 h-4 text-green-400" />
                        <span className="text-xs text-gray-400">PnL Tracking</span>
                    </div>
                    <div className="text-2xl font-bold text-white mb-1">
                        ${accounting?.cumulativePnL || '0.00'}
                    </div>
                    <div className="text-xs text-gray-500">
                        {accounting?.totalSwaps || 0} swaps tracked
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                        Avg: ${accounting?.avgPnLPerSwap || '0.00'}/swap
                    </div>
                </div>

                {/* MEV Protection Hook */}
                <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-700">
                    <div className="flex items-center gap-2 mb-2">
                        <Shield className="w-4 h-4 text-blue-400" />
                        <span className="text-xs text-gray-400">MEV Protection</span>
                    </div>
                    <div className="text-2xl font-bold text-white mb-1">
                        {mev?.protectedSwaps || 0}
                    </div>
                    <div className="text-xs text-gray-500">
                        {mev?.protectionRate || '0%'} protected
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                        {mev?.blockedAttacks || 0} attacks blocked
                    </div>
                </div>

                {/* Dynamic Fee Hook */}
                <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-700">
                    <div className="flex items-center gap-2 mb-2">
                        <Zap className="w-4 h-4 text-yellow-400" />
                        <span className="text-xs text-gray-400">Dynamic Fees</span>
                    </div>
                    <div className="text-2xl font-bold text-white mb-1">
                        {dynamicFee?.currentFeePct || '0.05%'}
                    </div>
                    <div className="text-xs text-gray-500">
                        {dynamicFee?.totalFeeChanges || 0} adjustments
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                        Avg: {dynamicFee?.avgFeePct || '0.05%'}
                    </div>
                </div>
            </div>

            {/* Detailed Stats */}
            {accounting && (
                <div className="mt-4 pt-4 border-t border-gray-700">
                    <div className="grid grid-cols-3 gap-4 text-xs">
                        <div>
                            <span className="text-gray-500">Slippage Error:</span>
                            <span className="text-white ml-2">{accounting.avgSlippageError || '0.00%'}</span>
                        </div>
                        <div>
                            <span className="text-gray-500">Fee Estimation:</span>
                            <span className="text-white ml-2">${accounting.avgFeeEstimationError || '0.00'}</span>
                        </div>
                        <div>
                            <span className="text-gray-500">Total Gas:</span>
                            <span className="text-white ml-2">${accounting.totalGasCost?.toFixed(2) || '0.00'}</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HookMonitor;
