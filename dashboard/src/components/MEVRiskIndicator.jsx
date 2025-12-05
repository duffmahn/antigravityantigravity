import React, { useEffect, useState } from 'react';
import { Shield, AlertTriangle, CheckCircle } from 'lucide-react';

const MEVRiskIndicator = () => {
    const [mevData, setMevData] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await fetch('http://localhost:3001/api/mev-protection');
                const json = await res.json();
                setMevData(json);
            } catch (e) {
                console.error("Failed to fetch MEV data", e);
            }
        };

        fetchData();
        const interval = setInterval(fetchData, 5000); // Update every 5s
        return () => clearInterval(interval);
    }, []);

    if (!mevData) return null;

    const riskLevel = mevData.summary?.avgRiskLevel || 0;
    const recentSandwiches = mevData.scenarios?.filter(s => s.recentSandwiches > 0).length || 0;

    let riskColor = 'text-green-400';
    let riskBg = 'bg-green-900/20';
    let riskLabel = 'LOW';
    let icon = <CheckCircle className="w-5 h-5" />;

    if (riskLevel > 60) {
        riskColor = 'text-red-400';
        riskBg = 'bg-red-900/20';
        riskLabel = 'HIGH';
        icon = <AlertTriangle className="w-5 h-5" />;
    } else if (riskLevel > 30) {
        riskColor = 'text-yellow-400';
        riskBg = 'bg-yellow-900/20';
        riskLabel = 'MEDIUM';
        icon = <Shield className="w-5 h-5" />;
    }

    return (
        <div className={`${riskBg} rounded-xl p-4 border border-gray-700`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-blue-400" />
                    <h3 className="text-sm font-semibold text-white">MEV Protection</h3>
                </div>
                <div className={`flex items-center gap-2 ${riskColor}`}>
                    {icon}
                    <span className="text-sm font-bold">{riskLabel}</span>
                </div>
            </div>

            <div className="mt-3 space-y-2">
                <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Risk Level:</span>
                    <span className={riskColor}>{riskLevel.toFixed(0)}/100</span>
                </div>
                <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Sandwich Attempts:</span>
                    <span className="text-white">{recentSandwiches}</span>
                </div>
                <div className="w-full bg-gray-700 rounded-full h-2 mt-2">
                    <div
                        className={`h-2 rounded-full transition-all ${riskLevel > 60 ? 'bg-red-500' :
                                riskLevel > 30 ? 'bg-yellow-500' : 'bg-green-500'
                            }`}
                        style={{ width: `${Math.min(100, riskLevel)}%` }}
                    />
                </div>
            </div>
        </div>
    );
};

export default MEVRiskIndicator;
