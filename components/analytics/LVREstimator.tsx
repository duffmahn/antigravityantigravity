'use client';

import { useState } from 'react';
import { Calculator, Info } from 'lucide-react';

export function LVREstimator() {
    const [volatility, setVolatility] = useState<number>(50); // Annualized volatility %
    const [liquidity, setLiquidity] = useState<number>(10000); // Position value in USD
    const [feeTier, setFeeTier] = useState<number>(0.05); // Fee tier %

    // LVR Approximation: (sigma^2 / 8) * Liquidity
    // This is a simplified model for a full range position.
    // For concentrated liquidity, it scales with concentration.
    const calculateLVR = () => {
        const sigma = volatility / 100;
        const lvr = (Math.pow(sigma, 2) / 8) * liquidity;
        return lvr;
    };

    const annualLVR = calculateLVR();
    const dailyLVR = annualLVR / 365;

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-orange-400 flex items-center gap-2">
                    <Calculator size={20} /> LVR Estimator
                </h3>
                <div className="group relative">
                    <Info size={16} className="text-gray-500 cursor-help" />
                    <div className="absolute right-0 w-64 p-2 bg-gray-800 text-xs text-gray-300 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                        Loss-Versus-Rebalancing (LVR) estimates the cost of adverse selection from arbitrageurs.
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div>
                    <label className="block text-xs text-gray-500 mb-1">Volatility (Annual %)</label>
                    <input
                        type="number"
                        value={volatility}
                        onChange={(e) => setVolatility(Number(e.target.value))}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg p-2 text-white"
                    />
                </div>
                <div>
                    <label className="block text-xs text-gray-500 mb-1">Position Value ($)</label>
                    <input
                        type="number"
                        value={liquidity}
                        onChange={(e) => setLiquidity(Number(e.target.value))}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg p-2 text-white"
                    />
                </div>
                <div>
                    <label className="block text-xs text-gray-500 mb-1">Fee Tier (%)</label>
                    <select
                        value={feeTier}
                        onChange={(e) => setFeeTier(Number(e.target.value))}
                        className="w-full bg-gray-950 border border-gray-800 rounded-lg p-2 text-white"
                    >
                        <option value={0.01}>0.01%</option>
                        <option value={0.05}>0.05%</option>
                        <option value={0.3}>0.3%</option>
                        <option value={1}>1.0%</option>
                    </select>
                </div>
            </div>

            <div className="p-4 bg-gray-950 rounded-lg border border-gray-800">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400">Estimated Annual LVR Cost</span>
                    <span className="text-xl font-bold text-red-400">-${annualLVR.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">Daily Cost</span>
                    <span className="text-sm font-mono text-red-400">-${dailyLVR.toFixed(2)}</span>
                </div>
            </div>
        </div>
    );
}
