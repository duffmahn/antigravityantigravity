import React, { useEffect, useState } from 'react';
import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area } from 'recharts';
import { Zap, Activity } from 'lucide-react';

const ThetaGammaChart = () => {
    const [data, setData] = useState([]);
    const [stats, setStats] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await fetch('http://localhost:3001/api/theta-gamma-enhanced');
                const json = await res.json();

                if (json.rawData) {
                    // Calculate Theta/Gamma ratio for each point
                    const processedData = json.rawData.map(d => ({
                        ...d,
                        ratio: d.volatility > 0 ? d.feesUSD / d.volatility : 0
                    }));
                    setData(processedData);
                    setStats(json.summary);
                }
            } catch (e) {
                console.error("Failed to fetch theta/gamma data", e);
            }
        };

        fetchData();
        // No need to poll frequently as this is historical analysis, but maybe once a minute
        const interval = setInterval(fetchData, 60000);
        return () => clearInterval(interval);
    }, []);

    if (data.length === 0) return null;

    return (
        <div className="bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-700 mt-6">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Zap className="w-6 h-6 text-yellow-400" />
                    <h2 className="text-xl font-bold text-white">Theta (Fees) vs Gamma (Volatility)</h2>
                </div>
                <div className="text-right">
                    <span className="text-sm text-gray-400">6-Month Analysis</span>
                    {stats && (
                        <div className="text-xs text-gray-500 mt-1">
                            Correlation: {stats.correlation.toFixed(3)} | Fee Sharpe: {stats.feeSharpe.toFixed(2)}
                        </div>
                    )}
                </div>
            </div>

            <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="block" stroke="#9CA3AF" fontSize={10} tickFormatter={(val) => val.toString().slice(-4)} />
                        <YAxis yAxisId="left" stroke="#9CA3AF" fontSize={12} label={{ value: 'Fees ($)', angle: -90, position: 'insideLeft' }} />
                        <YAxis yAxisId="right" orientation="right" stroke="#9CA3AF" fontSize={12} label={{ value: 'Volatility / Ratio', angle: 90, position: 'insideRight' }} />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '0.5rem' }}
                            itemStyle={{ color: '#E5E7EB' }}
                            labelStyle={{ color: '#9CA3AF' }}
                        />
                        <Legend />
                        <Bar yAxisId="left" dataKey="feesUSD" name="Theta (Fees)" fill="#FBBF24" opacity={0.8} />
                        <Line yAxisId="right" type="monotone" dataKey="volatility" name="Gamma (Vol)" stroke="#EF4444" strokeWidth={2} dot={false} />
                        <Line yAxisId="right" type="monotone" dataKey="ratio" name="Theta/Gamma Ratio" stroke="#10B981" strokeWidth={2} dot={false} strokeDasharray="5 5" />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default ThetaGammaChart;
