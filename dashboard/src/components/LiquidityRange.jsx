import React from 'react';
import { motion } from 'framer-motion';

export default function LiquidityRange({ currentPrice, positions }) {
    if (!positions || positions.length === 0 || typeof currentPrice !== 'number') return <div className="text-gray-500 text-center py-10">No active position</div>;

    const pos = positions[0]; // Visualize primary position
    // Convert ticks to price
    const lowerPrice = Math.pow(1.0001, pos.tickLower);
    const upperPrice = Math.pow(1.0001, pos.tickUpper);

    // Calculate relative position (0-100%)
    const range = upperPrice - lowerPrice;
    const progress = Math.min(Math.max(((currentPrice - lowerPrice) / range) * 100, 0), 100);

    return (
        <div className="space-y-4">
            <div className="flex justify-between text-sm text-gray-400">
                <span>${lowerPrice.toFixed(2)}</span>
                <span className="text-white font-bold">${currentPrice.toFixed(2)}</span>
                <span>${upperPrice.toFixed(2)}</span>
            </div>

            <div className="relative h-4 bg-gray-700 rounded-full overflow-hidden">
                {/* Range Bar */}
                <div className="absolute inset-0 bg-blue-900 opacity-30"></div>

                {/* Price Indicator */}
                <motion.div
                    className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)]"
                    initial={{ left: `${progress}%` }}
                    animate={{ left: `${progress}%` }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
            </div>

            <div className="flex justify-between text-xs text-gray-500">
                <span>Lower Bound</span>
                <span>Upper Bound</span>
            </div>

            <div className="mt-4 p-3 bg-gray-700/30 rounded-lg text-xs font-mono space-y-1">
                <div className="flex justify-between">
                    <span>ETH:</span>
                    <span className="text-white">{pos.amount0.toFixed(4)}</span>
                </div>
                <div className="flex justify-between">
                    <span>USDC:</span>
                    <span className="text-white">{pos.amount1.toFixed(2)}</span>
                </div>
            </div>
        </div>
    );
}
