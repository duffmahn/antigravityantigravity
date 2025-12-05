'use client';

import { useState, useEffect } from 'react';

interface Strategy {
    id: string;
    name: string;
    type: string;
    metrics: {
        pnl_usd: number;
        pnl_percent: number;
        current_equity: number;
        health_factor: number;
        eth_price_ref: number;
    };
}

export default function ActiveStrategies() {
    const [strategies, setStrategies] = useState<Strategy[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchStrategies = async () => {
        try {
            const res = await fetch('/api/strategies');
            const data = await res.json();
            setStrategies(data);
            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch strategies', error);
        }
    };

    useEffect(() => {
        fetchStrategies();
        const interval = setInterval(fetchStrategies, 5000); // Live Update every 5s
        return () => clearInterval(interval);
    }, []);

    if (loading) return <div className="p-6 text-gray-400">Loading Strategies...</div>;

    return (
        <div className="bg-[#1a1b23] rounded-xl p-6 border border-gray-800">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    🧱 Active Money Legos
                </h2>
                <span className="text-xs text-gray-500 animate-pulse">● Live Monitoring</span>
            </div>

            <div className="space-y-4">
                {strategies.map((s) => (
                    <div key={s.id} className="bg-[#15161c] p-4 rounded-lg border border-gray-800 hover:border-blue-500/30 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <h3 className="font-bold text-white">{s.name}</h3>
                                <p className="text-xs text-gray-400 uppercase tracking-wider">{s.type}</p>
                            </div>
                            <div className={`text-right ${s.metrics.pnl_usd >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                <div className="font-mono font-bold text-lg">
                                    {s.metrics.pnl_usd >= 0 ? '+' : ''}{s.metrics.pnl_usd.toFixed(2)} USD
                                </div>
                                <div className="text-xs">
                                    {s.metrics.pnl_percent.toFixed(2)}%
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4 text-sm mb-3">
                            <div>
                                <p className="text-gray-500 text-xs">Net Equity</p>
                                <p className="text-white font-mono">${s.metrics.current_equity.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-gray-500 text-xs">Health Factor</p>
                                <p className={`font-mono font-bold ${s.metrics.health_factor < 1.2 ? 'text-red-500' : 'text-green-500'}`}>
                                    {s.metrics.health_factor.toFixed(2)}
                                </p>
                            </div>
                            <div>
                                <p className="text-gray-500 text-xs">ETH Price</p>
                                <p className="text-gray-300 font-mono">${s.metrics.eth_price_ref.toFixed(0)}</p>
                            </div>
                        </div>

                        {/* Composition Bar */}
                        <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden flex">
                            <div className="h-full bg-blue-500" style={{ width: '50%' }} title="Collateral"></div>
                            <div className="h-full bg-purple-500" style={{ width: '30%' }} title="LP"></div>
                            <div className="h-full bg-red-500" style={{ width: '20%' }} title="Debt"></div>
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                            <span>Collateral</span>
                            <span>LP Position</span>
                            <span>Debt</span>
                        </div>
                    </div>
                ))}

                {strategies.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                        No active strategies. Deploy a recipe to see it here.
                    </div>
                )}
            </div>
        </div>
    );
}
