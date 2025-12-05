import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

export default function MetricCard({ title, value, subValue, icon, color, trend }) {
    return (
        <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700 flex items-center justify-between hover:border-gray-600 transition-colors">
            <div className="flex-1">
                <p className="text-gray-400 text-sm font-medium">{title}</p>
                <div className="flex items-baseline gap-2 mt-1">
                    <p className={`text-2xl font-bold ${color || 'text-white'}`}>{value}</p>
                    {trend && (
                        trend === 'up'
                            ? <TrendingUp className="w-4 h-4 text-green-400" />
                            : <TrendingDown className="w-4 h-4 text-red-400" />
                    )}
                </div>
                {subValue && <p className="text-xs text-gray-500 mt-1">{subValue}</p>}
            </div>
            <div className="p-3 bg-gray-700 rounded-lg bg-opacity-50">
                {icon}
            </div>
        </div>
    );
}
