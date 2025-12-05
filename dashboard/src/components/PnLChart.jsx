import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

export default function PnLChart({ trades }) {
    if (!trades || trades.length === 0) return <div className="text-gray-500 text-center py-10">No trade data available</div>;

    // Transform trade data for chart
    const data = trades.map((t, idx) => {
        const date = new Date(t.timestamp);
        return {
            time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            fullTime: date.toLocaleString(),
            value: t.portfolioValue || 0,
            hodl: t.hodlValue || 0,
            index: idx
        };
    });

    // Sample data if too many points (performance)
    const sampledData = data.length > 100
        ? data.filter((_, i) => i % Math.floor(data.length / 100) === 0 || i === data.length - 1)
        : data;

    return (
        <div className="w-full" style={{ height: '256px' }}>
            <AreaChart
                width={800}
                height={256}
                data={sampledData}
                margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
            >
                <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorHodl" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis
                    dataKey="time"
                    stroke="#9CA3AF"
                    fontSize={12}
                    tickMargin={10}
                    minTickGap={50}
                />
                <YAxis
                    stroke="#9CA3AF"
                    fontSize={12}
                    tickFormatter={(val) => `$${(val / 1000).toFixed(1)}k`}
                />
                <Tooltip
                    contentStyle={{
                        backgroundColor: '#1F2937',
                        borderColor: '#374151',
                        borderRadius: '8px',
                        color: '#fff'
                    }}
                    itemStyle={{ color: '#fff' }}
                    labelStyle={{ color: '#9CA3AF' }}
                    formatter={(value, name) => [`$${value.toFixed(2)}`, name === 'value' ? 'Portfolio' : 'HODL']}
                />
                <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorValue)"
                    name="Portfolio"
                />
                <Area
                    type="monotone"
                    dataKey="hodl"
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    fillOpacity={1}
                    fill="url(#colorHodl)"
                    name="HODL"
                />
            </AreaChart>
        </div>
    );
}
