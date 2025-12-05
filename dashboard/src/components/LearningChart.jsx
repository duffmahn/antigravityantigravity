import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, Brain } from 'lucide-react';

const LearningChart = () => {
    const [data, setData] = useState([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await fetch('http://localhost:3001/api/learning');
                const json = await res.json();

                // Process data for chart
                // We want to plot Score (PnL or Sharpe) over time
                const chartData = json
                    .filter(item => (item.result && typeof item.result.pnl === 'number') || typeof item.sharpe === 'number')
                    .map(item => ({
                        timestamp: new Date(item.timestamp).toLocaleTimeString(),
                        pnl: item.result ? item.result.pnl : null,
                        sharpe: item.sharpe || null,
                        type: item.sharpe ? 'Validation' : 'Training',
                        config: item.config
                    }))
                    .slice(-50); // Show last 50 points

                setData(chartData);
            } catch (e) {
                console.error("Failed to fetch learning data", e);
            }
        };

        fetchData();
        const interval = setInterval(fetchData, 10000); // Update every 10s
        return () => clearInterval(interval);
    }, []);

    if (data.length === 0) return null;

    return (
        <div className="bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-700 mt-6">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Brain className="w-6 h-6 text-purple-400" />
                    <h2 className="text-xl font-bold text-white">Learning Curve (PnL)</h2>
                </div>
                <span className="text-sm text-gray-400">Last 50 Simulations</span>
            </div>

            <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="timestamp" stroke="#9CA3AF" fontSize={12} />
                        <YAxis stroke="#9CA3AF" fontSize={12} />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '0.5rem' }}
                            itemStyle={{ color: '#E5E7EB' }}
                            labelStyle={{ color: '#9CA3AF' }}
                        />
                        <Legend />
                        <Line
                            type="monotone"
                            dataKey="pnl"
                            stroke="#8B5CF6"
                            strokeWidth={2}
                            dot={{ fill: '#8B5CF6', r: 4 }}
                            activeDot={{ r: 6 }}
                            name="PnL ($)"
                        />
                        <Line
                            type="monotone"
                            dataKey="sharpe"
                            stroke="#10B981"
                            strokeWidth={2}
                            dot={{ fill: '#10B981', r: 4 }}
                            activeDot={{ r: 6 }}
                            name="Sharpe Ratio"
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default LearningChart;
