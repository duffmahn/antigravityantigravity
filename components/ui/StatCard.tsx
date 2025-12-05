import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
    label: string;
    value: string;
    subValue?: string;
    trend?: 'up' | 'down' | 'neutral';
    trendValue?: string;
    icon?: LucideIcon;
    className?: string;
}

export function StatCard({ label, value, subValue, trend, trendValue, icon: Icon, className }: StatCardProps) {
    return (
        <div className={cn("p-6 rounded-xl bg-gray-900/50 border border-gray-800 backdrop-blur-sm hover:border-gray-700 transition-all duration-200 group", className)}>
            <div className="flex justify-between items-start mb-4">
                <span className="text-sm font-medium text-gray-400">{label}</span>
                {Icon && <Icon size={18} className="text-gray-500 group-hover:text-blue-400 transition-colors" />}
            </div>

            <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white tracking-tight font-mono">{value}</span>
                {subValue && <span className="text-sm text-gray-500">{subValue}</span>}
            </div>

            {trend && (
                <div className={cn("mt-2 text-xs font-medium flex items-center gap-1",
                    trend === 'up' ? "text-green-400" : trend === 'down' ? "text-red-400" : "text-gray-400"
                )}>
                    {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '•'}
                    {trendValue}
                    <span className="text-gray-500 ml-1">vs last 24h</span>
                </div>
            )}
        </div>
    );
}
