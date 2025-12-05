'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchStablecoinMarketCap } from '@/lib/api/defillama';
import { DollarSign, TrendingUp } from 'lucide-react';

export function StablecoinOverview() {
    const { data, isLoading } = useQuery({
        queryKey: ['stablecoins'],
        queryFn: fetchStablecoinMarketCap,
    });

    if (isLoading) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 animate-pulse h-40"></div>;

    const stablecoins = data?.peggedAssets || [];
    const totalMarketCap = stablecoins.reduce((acc: number, coin: any) => acc + (coin.circulating?.peggedUSD || 0), 0);
    const topStables = stablecoins.slice(0, 3);

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
            <h3 className="text-xl font-semibold mb-4 text-green-400 flex items-center gap-2">
                <DollarSign size={20} /> Stablecoin Market
            </h3>

            <div className="mb-6">
                <span className="text-sm text-gray-400">Total Market Cap</span>
                <div className="text-3xl font-bold text-white">
                    ${(totalMarketCap / 1e9).toFixed(2)}B
                </div>
            </div>

            <div className="space-y-4">
                {topStables.map((coin: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-gray-950 border border-gray-800">
                        <div className="flex items-center gap-3">
                            <span className="text-gray-500 font-mono">#{idx + 1}</span>
                            <div>
                                <div className="font-bold">{coin.symbol}</div>
                                <div className="text-xs text-gray-500">{coin.name}</div>
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="font-mono">${(coin.circulating?.peggedUSD / 1e9).toFixed(2)}B</div>
                            {coin.price && (
                                <div className={`text-xs ${coin.price > 1.001 ? 'text-green-500' : coin.price < 0.999 ? 'text-red-500' : 'text-gray-500'}`}>
                                    ${coin.price.toFixed(4)}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
