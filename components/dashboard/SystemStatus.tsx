'use client';

import { useEffect, useState } from 'react';
import { Activity, Brain, Database, Zap, Clock } from 'lucide-react';

type StatusData = {
    status: string;
    step: number;
    total_steps: number;
    message: string;
    timestamp: string;
};

export function SystemStatus() {
    const [data, setData] = useState<StatusData | null>(null);

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const res = await fetch('/api/status');
                const json = await res.json();
                setData(json);
            } catch (e) {
                console.error('Failed to fetch status', e);
            }
        };

        fetchStatus();
        const interval = setInterval(fetchStatus, 5000); // Poll every 5s
        return () => clearInterval(interval);
    }, []);

    if (!data) return null;

    const getIcon = () => {
        switch (data.status) {
            case 'Researching': return <Brain className="w-5 h-5 text-blue-400 animate-pulse" />;
            case 'Analyzing': return <Activity className="w-5 h-5 text-purple-400 animate-pulse" />;
            case 'Backtesting': return <Database className="w-5 h-5 text-yellow-400 animate-pulse" />;
            case 'Executing': return <Zap className="w-5 h-5 text-green-400 animate-pulse" />;
            case 'Sleeping': return <Clock className="w-5 h-5 text-gray-400" />;
            default: return <Activity className="w-5 h-5 text-gray-400" />;
        }
    };

    const getProgress = () => {
        if (data.step === 0) return 100; // Sleeping is "done" waiting for next
        return (data.step / data.total_steps) * 100;
    };

    return (
        <div className="p-4 bg-gray-900/50 border border-gray-800 rounded-xl backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    {getIcon()}
                    <span className="font-semibold text-white">{data.status}</span>
                </div>
                <span className="text-xs text-gray-500 font-mono">
                    {new Date(data.timestamp).toLocaleTimeString()}
                </span>
            </div>

            <p className="text-sm text-gray-400 mb-3">{data.message}</p>

            {/* Progress Bar */}
            <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
                <div
                    className={`h-full rounded-full transition-all duration-500 ${data.status === 'Sleeping' ? 'bg-gray-600' : 'bg-blue-500'
                        }`}
                    style={{ width: `${getProgress()}%` }}
                />
            </div>

            {data.status === 'Sleeping' && (
                <div className="mt-2 text-xs text-gray-500 text-center">
                    Next cycle in ~5 mins
                </div>
            )}
        </div>
    );
}
