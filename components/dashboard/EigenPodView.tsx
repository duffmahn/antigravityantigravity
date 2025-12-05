'use client';

import { useEigenPod } from '@/hooks/useEigenPod';
import { Layers, Server } from 'lucide-react';

export function EigenPodView() {
    const { hasPod, podAddress, validatorCount } = useEigenPod();

    if (!hasPod) return null;

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
                <Layers size={100} />
            </div>

            <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 text-blue-400">
                <Layers size={24} /> EigenLayer Pod
            </h3>

            <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col">
                    <span className="text-sm text-gray-400">Status</span>
                    <span className="text-lg font-bold text-green-400">Active</span>
                </div>
                <div className="flex flex-col">
                    <span className="text-sm text-gray-400">Validators</span>
                    <div className="flex items-center gap-2">
                        <Server size={16} className="text-gray-500" />
                        <span className="text-lg font-bold">{validatorCount}</span>
                    </div>
                </div>
                <div className="col-span-2">
                    <span className="text-sm text-gray-400">Pod Address</span>
                    <div className="font-mono text-sm text-gray-300 break-all">
                        {podAddress}
                    </div>
                </div>
            </div>
        </div>
    );
}
