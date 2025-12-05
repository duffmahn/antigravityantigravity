'use client';

import { featuredHooks, Hook } from '@/data/hooks';
import { ExternalLink, Shield, TrendingUp, Activity, Lock } from 'lucide-react';

const categoryIcons = {
    'Yield': TrendingUp,
    'Risk Management': Shield,
    'Trading': Activity,
    'Compliance': Lock,
    'Other': Activity
};

export function HookList() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredHooks.map((hook, idx) => {
                const Icon = categoryIcons[hook.category] || Activity;
                return (
                    <div key={idx} className="p-6 rounded-xl bg-gray-900 border border-gray-800 hover:border-blue-500/50 transition-colors group">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-2 rounded-lg bg-gray-800 text-blue-400 group-hover:text-blue-300 transition-colors">
                                <Icon size={20} />
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-full border ${hook.riskLevel === 'High' ? 'border-red-500/30 text-red-400 bg-red-500/10' :
                                    hook.riskLevel === 'Medium' ? 'border-yellow-500/30 text-yellow-400 bg-yellow-500/10' :
                                        'border-green-500/30 text-green-400 bg-green-500/10'
                                }`}>
                                {hook.riskLevel} Risk
                            </span>
                        </div>

                        <h3 className="text-lg font-bold mb-2 text-gray-100">{hook.name}</h3>
                        <p className="text-sm text-gray-400 mb-4 h-10 line-clamp-2">{hook.description}</p>

                        <div className="flex items-center justify-between mt-auto">
                            <span className="text-xs text-gray-500 bg-gray-950 px-2 py-1 rounded">{hook.category}</span>
                            <a
                                href={hook.githubUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 transition-colors"
                            >
                                View Code <ExternalLink size={14} />
                            </a>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
