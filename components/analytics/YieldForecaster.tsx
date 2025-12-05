'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchPoolChart } from '@/lib/api/defillama';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { BrainCircuit, Loader2 } from 'lucide-react';

// Simple Linear Regression for client-side forecasting
function calculateRegression(data: any[]) {
    const n = data.length;
    if (n === 0) return { slope: 0, intercept: 0 };

    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    for (let i = 0; i < n; i++) {
        sumX += i;
        sumY += data[i].apy;
        sumXY += i * data[i].apy;
        sumXX += i * i;
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
}

export function YieldForecaster() {
    // Hardcoded pool ID for prototype (e.g., a popular ETH-USDC pool or similar high-yield pool)
    // Using a known pool ID from DeFi Llama (e.g., 747c1d2a-c668-4682-b9f9-296708a3dd90 is Lido stETH)
    // Let's use a stable pool for clearer trend: 639a6973-e52c-4229-8640-2f07d2465061 (Aave v3 USDC)
    const POOL_ID = '639a6973-e52c-4229-8640-2f07d2465061';
    const POOL_NAME = 'Aave V3 USDC';

    const { data, isLoading } = useQuery({
        queryKey: ['poolChart', POOL_ID],
        queryFn: () => fetchPoolChart(POOL_ID),
    });

    if (isLoading) {
        return (
            <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 h-[400px] flex items-center justify-center">
                <Loader2 className="animate-spin text-blue-500" size={32} />
            </div>
        );
    }

    const chartData = data?.data || [];

    // Process last 30 days for the model
    const recentData = chartData.slice(-30).map((d: any, i: number) => ({
        day: i,
        date: new Date(d.timestamp).toLocaleDateString(),
        apy: d.apy,
        type: 'Historical'
    }));

    // Train Model
    const { slope, intercept } = calculateRegression(recentData);

    // Generate Forecast (Next 7 days)
    const forecastData = [];
    const lastDayIndex = recentData.length - 1;

    for (let i = 1; i <= 7; i++) {
        const nextDayIndex = lastDayIndex + i;
        const predictedAPY = slope * nextDayIndex + intercept;
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + i);

        forecastData.push({
            day: nextDayIndex,
            date: nextDate.toLocaleDateString(),
            apy: Math.max(0, predictedAPY), // Clamp to 0
            type: 'Forecast'
        });
    }

    const fullData = [...recentData, ...forecastData];
    const currentAPY = recentData[recentData.length - 1]?.apy || 0;
    const forecastedAPY = forecastData[forecastData.length - 1]?.apy || 0;
    const trend = forecastedAPY > currentAPY ? 'Up' : 'Down';

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 col-span-1 lg:col-span-2">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h3 className="text-xl font-semibold text-purple-400 flex items-center gap-2">
                        <BrainCircuit size={24} /> Yield Forecaster (Beta)
                    </h3>
                    <p className="text-sm text-gray-400 mt-1">
                        Predicting 7-day APY trend for <span className="text-white font-medium">{POOL_NAME}</span>
                    </p>
                </div>
                <div className="text-right">
                    <div className="text-xs text-gray-500">Forecast Trend</div>
                    <div className={`text-lg font-bold ${trend === 'Up' ? 'text-green-400' : 'text-red-400'}`}>
                        {trend.toUpperCase()} ({(forecastedAPY).toFixed(2)}%)
                    </div>
                </div>
            </div>

            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={fullData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis
                            dataKey="date"
                            stroke="#9CA3AF"
                            fontSize={12}
                            tickMargin={10}
                            minTickGap={30}
                        />
                        <YAxis
                            stroke="#9CA3AF"
                            fontSize={12}
                            tickFormatter={(val) => `${val.toFixed(1)}%`}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#111827', borderColor: '#374151' }}
                            itemStyle={{ color: '#E5E7EB' }}
                            formatter={(val: number) => [`${val.toFixed(2)}%`, 'APY']}
                        />
                        <ReferenceLine x={recentData[recentData.length - 1].date} stroke="#6B7280" strokeDasharray="3 3" label="Today" />
                        <Line
                            type="monotone"
                            dataKey="apy"
                            stroke="#8B5CF6"
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg text-xs text-purple-200">
                <strong>ML Model:</strong> Linear Regression on last 30 days.
                <br />
                This is a client-side prototype. For production alpha, we would upgrade to an LSTM model running on a Python backend.
            </div>
        </div>
    );
}
