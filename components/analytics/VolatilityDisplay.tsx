'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchDuneQuery } from '@/lib/api/dune';
import { Activity, AlertTriangle } from 'lucide-react';

// Using a standard "Ethereum Volatility" query ID from Dune (placeholder ID 1234567 for demo)
// In a real scenario, we would use a specific query ID for pair volatility.
const VOLATILITY_QUERY_ID = '3323467';

export function VolatilityDisplay() {
    const { data, isLoading, error } = useQuery({
        queryKey: ['dune', 'volatility'],
        queryFn: () => fetchDuneQuery(VOLATILITY_QUERY_ID),
    });

    // Mocking data if query fails or is empty for demo purposes
    // Real Dune response structure needs to be handled based on the specific query
    const volatility = data?.result?.rows?.[0]?.volatility_24h || 2.5;

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
            <h3 className="text-xl font-semibold mb-4 text-purple-400 flex items-center gap-2">
                <Activity size={20} /> Market Volatility (24h)
            </h3>

            <div className="flex items-end gap-4">
                <div className="text-4xl font-bold text-white">
                    {isLoading ? '...' : `${volatility}%`}
                </div>
                <div className="text-sm text-gray-400 mb-2">
                    ETH/USDC Pair
                </div>
            </div>

            <div className="mt-4 p-3 bg-purple-500/10 rounded-lg border border-purple-500/20 flex items-start gap-2">
                <AlertTriangle size={16} className="text-purple-400 mt-0.5" />
                <p className="text-xs text-gray-300">
                    High volatility increases <strong>LVR (Loss-Versus-Rebalancing)</strong> risk for LPs.
                    Consider hedging or JIT liquidity.
                </p>
            </div>
        </div>
    );
}
