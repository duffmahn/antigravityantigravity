import { useQuery } from '@tanstack/react-query';
import { fetchPools } from '@/lib/api/defillama';
import { TrendingUp, Filter, ExternalLink, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';

export function ProfitablePools() {
    const [filter, setFilter] = useState<'all' | 'eth' | 'btc' | 'stable'>('all');

    const { data, isLoading } = useQuery({
        queryKey: ['pools'],
        queryFn: fetchPools,
    });

    if (isLoading) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 animate-pulse h-64"></div>;

    const pools = data?.data || [];

    // Filter logic
    const filteredPools = pools.filter((pool: any) => {
        const symbol = pool.symbol.toLowerCase();
        const chain = pool.chain.toLowerCase();

        // Basic filtering for major assets and LSTs
        const isETH = symbol.includes('eth') || symbol.includes('steth') || symbol.includes('reth');
        const isBTC = symbol.includes('btc') || symbol.includes('wbtc') || symbol.includes('tbtc');
        const isStable = symbol.includes('usdc') || symbol.includes('usdt') || symbol.includes('dai');

        if (filter === 'eth') return isETH;
        if (filter === 'btc') return isBTC;
        if (filter === 'stable') return isStable;

        // Default 'all' shows high TVL pools of interest
        return (isETH || isBTC || isStable) && pool.tvlUsd > 1000000;
    })
        .sort((a: any, b: any) => b.apy - a.apy)
        .slice(0, 5);

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 col-span-1 lg:col-span-2">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <h3 className="text-xl font-semibold text-green-400 flex items-center gap-2">
                    <TrendingUp size={20} /> Top Yield Opportunities
                </h3>

                <div className="flex items-center gap-2 bg-gray-950 p-1 rounded-lg border border-gray-800">
                    <Filter size={14} className="ml-2 text-gray-500" />
                    {['all', 'eth', 'btc', 'stable'].map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f as any)}
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${filter === f
                                ? 'bg-gray-800 text-white'
                                : 'text-gray-500 hover:text-gray-300'
                                }`}
                        >
                            {f.toUpperCase()}
                        </button>
                    ))}
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="text-xs text-gray-500 uppercase bg-gray-950/50">
                        <tr>
                            <th className="px-4 py-3 rounded-l-lg">Pool</th>
                            <th className="px-4 py-3">Chain</th>
                            <th className="px-4 py-3">TVL</th>
                            <th className="px-4 py-3 text-right">APY</th>
                            <th className="px-4 py-3 rounded-r-lg text-right">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                        {filteredPools.map((pool: any) => (
                            <tr key={pool.pool} className="hover:bg-gray-800/50 transition-colors">
                                <td className="px-4 py-3 font-medium text-white">
                                    {pool.symbol}
                                    <div className="text-xs text-gray-500">{pool.project}</div>
                                </td>
                                <td className="px-4 py-3 text-gray-400">{pool.chain}</td>
                                <td className="px-4 py-3 text-gray-400">${(pool.tvlUsd / 1e6).toFixed(1)}M</td>
                                <td className="px-4 py-3 text-right font-bold text-green-400">
                                    {pool.apy.toFixed(2)}%
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <div className="flex items-center justify-end gap-3">
                                        <Link
                                            href={`/analytics/pool/${pool.pool}`}
                                            className="inline-flex items-center gap-1 text-purple-400 hover:text-purple-300"
                                        >
                                            Inspect <ShieldCheck size={12} />
                                        </Link>
                                        <a
                                            href={`https://defillama.com/yields/pool/${pool.pool}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                                        >
                                            External <ExternalLink size={12} />
                                        </a>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
