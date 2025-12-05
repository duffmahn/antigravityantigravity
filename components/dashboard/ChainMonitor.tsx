'use client';

import { useBlockNumber, useGasPrice } from 'wagmi';
import { Activity, Zap, Box } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ChainMonitor() {
    const { data: blockNumber } = useBlockNumber();
    const { data: gasPrice } = useGasPrice();
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    useEffect(() => {
        setLastUpdated(new Date());
    }, [blockNumber]);

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-blue-400 flex items-center gap-2">
                    <Activity size={20} /> Chain Monitor
                </h3>
                <span className="text-xs text-gray-500 animate-pulse">Live</span>
            </div>

            <div className="grid grid-cols-2 gap-4">
                {/* Block Number */}
                <div className="p-3 rounded-lg bg-gray-950 border border-gray-800 flex flex-col gap-1">
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Box size={12} /> Current Block
                    </span>
                    <span className="text-xl font-mono font-bold text-gray-200">
                        {blockNumber ? blockNumber.toString() : '...'}
                    </span>
                </div>

                {/* Gas Price */}
                <div className="p-3 rounded-lg bg-gray-950 border border-gray-800 flex flex-col gap-1">
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Zap size={12} /> Gas Price
                    </span>
                    <span className="text-xl font-mono font-bold text-yellow-400">
                        {gasPrice ? `${(Number(gasPrice) / 1e9).toFixed(2)} Gwei` : '...'}
                    </span>
                </div>
            </div>

            <div className="mt-4 text-xs text-gray-600 text-right">
                {lastUpdated && `Last block: ${lastUpdated.toLocaleTimeString()}`}
            </div>
        </div>
    );
}
