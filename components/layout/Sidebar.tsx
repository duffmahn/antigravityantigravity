'use client';

import {
    LayoutDashboard,
    LineChart,
    Shield,
    Settings,
    Activity,
    Zap,
    Layers
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
    { label: 'Overview', icon: LayoutDashboard, href: '/dashboard' },
    { label: 'Analytics', icon: LineChart, href: '/analytics' },
    { label: 'Strategies', icon: Zap, href: '/strategies' },
    { label: 'Risk', icon: Shield, href: '/risk' }, // Placeholder for future
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <div className="w-64 h-screen bg-gray-950 border-r border-gray-800 flex flex-col fixed left-0 top-0 z-50">
            <div className="p-6 flex items-center gap-3 border-b border-gray-800/50">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
                    <Activity className="text-white" size={20} />
                </div>
                <span className="font-bold text-lg tracking-tight text-white">DeFi Manager</span>
            </div>

            <nav className="flex-1 p-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200",
                                isActive
                                    ? "bg-blue-600/10 text-blue-400 border border-blue-600/20"
                                    : "text-gray-400 hover:bg-gray-900 hover:text-gray-200"
                            )}
                        >
                            <item.icon size={18} />
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            <div className="p-4 border-t border-gray-800/50">
                <div className="bg-gray-900/50 rounded-xl p-4 border border-gray-800">
                    <div className="flex items-center gap-2 mb-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        <span className="text-xs font-mono text-gray-400">SYSTEM ONLINE</span>
                    </div>
                    <div className="text-xs text-gray-500">
                        Block: <span className="text-gray-300 font-mono">19283742</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
