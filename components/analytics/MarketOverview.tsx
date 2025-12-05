'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchProtocolTVL } from '@/lib/api/defillama';

export function MarketOverview() {
    const { data: uniswapData, isLoading: uniLoading } = useQuery({
        queryKey: ['tvl', 'uniswap-v3'],
        queryFn: () => fetchProtocolTVL('uniswap-v3'),
    });

    const { data: aaveData, isLoading: aaveLoading } = useQuery({
        queryKey: ['tvl', 'aave-v3'],
        queryFn: () => fetchProtocolTVL('aave-v3'),
    });

    if (uniLoading || aaveLoading) return <div className="animate-pulse h-40 bg-gray-900 rounded-xl"></div>;

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
                <h3 className="text-xl font-semibold mb-2 text-pink-500">Uniswap V3 TVL</h3>
                <p className="text-3xl font-bold">
                    ${uniswapData?.tvl ? (uniswapData.tvl / 1e9).toFixed(2) : '0'}B
                </p>
            </div>
            <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
                <h3 className="text-xl font-semibold mb-2 text-purple-400">Aave V3 TVL</h3>
                <p className="text-3xl font-bold">
                    ${aaveData?.tvl ? (aaveData.tvl / 1e9).toFixed(2) : '0'}B
                </p>
            </div>
        </div>
    );
}
