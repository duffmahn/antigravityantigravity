'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchPools, fetchPoolChart } from '@/lib/api/defillama';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, LineChart, Line, XAxis, YAxis, CartesianGrid } from 'recharts';
import { ShieldCheck, AlertTriangle, TrendingUp, ExternalLink, Loader2 } from 'lucide-react';
import Link from 'next/link';

interface PoolInspectorProps {
    poolId: string;
}

export function PoolInspector({ poolId }: PoolInspectorProps) {
    // Fetch all pools to find the specific one (DeFi Llama doesn't have a single pool endpoint by ID easily accessible without auth sometimes, but we can filter from the main list or use the chart endpoint for history)
    // Actually, we can use the chart endpoint for history, but for metadata we might need to filter the big list or pass data. 
    // For robustness, let's fetch the big list and find it. It's cached by React Query anyway.
    const { data: poolsData, isLoading: poolsLoading } = useQuery({
        queryKey: ['pools'],
        queryFn: fetchPools,
    });

    const { data: chartData, isLoading: chartLoading } = useQuery({
        queryKey: ['poolChart', poolId],
        queryFn: () => fetchPoolChart(poolId),
    });

    if (poolsLoading || chartLoading) {
        return (
            <div className="flex items-center justify-center h-[50vh]">
                <Loader2 className="animate-spin text-blue-500" size={48} />
            </div>
        );
    }

    const pool = poolsData?.data?.find((p: any) => p.pool === poolId);

    if (!pool) {
        return <div className="text-red-500">Pool not found.</div>;
    }

    // Yield Analysis
    const totalApy = pool.apy;
    const baseApy = pool.apyBase || 0;
    const rewardApy = pool.apyReward || 0;
    const realYieldRatio = totalApy > 0 ? (baseApy / totalApy) * 100 : 0;

    const yieldComposition = [
        { name: 'Base Yield (Fees/Staking)', value: baseApy, color: '#4ade80' }, // Green
        { name: 'Reward Yield (Incentives)', value: rewardApy, color: '#f472b6' }, // Pink
    ].filter(d => d.value > 0);

    // Chart Data Processing
    const history = chartData?.data || [];
    const formattedHistory = history.map((d: any) => ({
        date: new Date(d.timestamp).toLocaleDateString(),
        apy: d.apy,
        tvl: d.tvlUsd,
    }));

    return (
        <div className="flex flex-col gap-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <div className="flex items-center gap-2 text-gray-400 mb-1">
                        <Link href="/analytics" className="hover:text-white transition-colors">Analytics</Link>
                        <span>/</span>
                        <span>Pool Inspector</span>
                    </div>
                    <h1 className="text-3xl font-bold flex items-center gap-3">
                        {pool.project} - {pool.symbol}
                        <span className="text-sm font-normal px-2 py-1 bg-gray-800 rounded-lg text-gray-300">{pool.chain}</span>
                    </h1>
                </div>
                <a
                    href={`https://defillama.com/yields/pool/${poolId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-medium transition-colors"
                >
                    View on DeFi Llama <ExternalLink size={16} />
                </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Yield Validation Card */}
                <div className="lg:col-span-1 p-6 rounded-xl bg-gray-900 border border-gray-800 flex flex-col gap-6">
                    <h3 className="text-xl font-semibold flex items-center gap-2">
                        <ShieldCheck className={realYieldRatio > 50 ? "text-green-400" : "text-yellow-400"} />
                        Yield Validation
                    </h3>

                    <div className="h-48 w-full relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={yieldComposition}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {yieldComposition.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#111827', borderColor: '#374151' }}
                                    itemStyle={{ color: '#E5E7EB' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
                            <span className="text-2xl font-bold">{totalApy.toFixed(2)}%</span>
                            <span className="text-xs text-gray-500">Total APY</span>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-green-400"></div>
                                <span className="text-gray-300">Base Yield</span>
                            </div>
                            <span className="font-mono font-bold">{baseApy.toFixed(2)}%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-pink-400"></div>
                                <span className="text-gray-300">Rewards</span>
                            </div>
                            <span className="font-mono font-bold">{rewardApy.toFixed(2)}%</span>
                        </div>
                    </div>

                    <div className={`p-4 rounded-lg border ${realYieldRatio > 70 ? 'bg-green-500/10 border-green-500/20' : 'bg-yellow-500/10 border-yellow-500/20'}`}>
                        <div className="text-sm font-semibold mb-1">
                            {realYieldRatio > 70 ? 'Sustainable Yield' : 'Incentive Heavy'}
                        </div>
                        <div className="text-xs opacity-80">
                            {realYieldRatio.toFixed(0)}% of returns come from real fees/staking.
                            {realYieldRatio < 50 && ' Be cautious of token dilution.'}
                        </div>
                    </div>

                    {pool.predictions && (
                        <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
                            <div className="text-sm font-semibold mb-1 text-blue-300">AI Prediction</div>
                            <div className="flex justify-between items-center">
                                <span>{pool.predictions.predictedClass}</span>
                                <span className="font-mono">{pool.predictions.predictedProbability}% Conf.</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Activity Chart */}
                <div className="lg:col-span-2 p-6 rounded-xl bg-gray-900 border border-gray-800">
                    <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                        <TrendingUp size={20} /> Historical Activity
                    </h3>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={formattedHistory}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                                <XAxis
                                    dataKey="date"
                                    stroke="#9CA3AF"
                                    fontSize={12}
                                    tickMargin={10}
                                    minTickGap={30}
                                />
                                <YAxis
                                    yAxisId="left"
                                    stroke="#9CA3AF"
                                    fontSize={12}
                                    tickFormatter={(val) => `${val.toFixed(1)}%`}
                                />
                                <YAxis
                                    yAxisId="right"
                                    orientation="right"
                                    stroke="#6B7280"
                                    fontSize={12}
                                    tickFormatter={(val) => `$${(val / 1e6).toFixed(0)}M`}
                                />
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#111827', borderColor: '#374151' }}
                                    itemStyle={{ color: '#E5E7EB' }}
                                />
                                <Line
                                    yAxisId="left"
                                    type="monotone"
                                    dataKey="apy"
                                    stroke="#8B5CF6"
                                    strokeWidth={2}
                                    dot={false}
                                    name="APY"
                                />
                                <Line
                                    yAxisId="right"
                                    type="monotone"
                                    dataKey="tvl"
                                    stroke="#3B82F6"
                                    strokeWidth={2}
                                    dot={false}
                                    name="TVL"
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="mt-4 text-xs text-gray-500 text-center">
                        Comparing APY trends vs TVL flows helps identify if yield is diluting as capital enters.
                    </div>
                </div>
            </div>
        </div>
    );
}
