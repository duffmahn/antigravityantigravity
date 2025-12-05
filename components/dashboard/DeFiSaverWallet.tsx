'use client';

import { useDeFiSaverProxy } from '@/hooks/useDeFiSaverProxy';
import { Shield, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

interface DeFiSaverWalletProps {
    onSelectProxy: (address: string) => void;
}

export function DeFiSaverWallet({ onSelectProxy }: DeFiSaverWalletProps) {
    const { proxyAddress, isLoading } = useDeFiSaverProxy();

    if (isLoading) return <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 animate-pulse h-32"></div>;
    if (!proxyAddress) return null;

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
                <Shield size={100} />
            </div>

            <h3 className="text-xl font-semibold mb-2 flex items-center gap-2 text-green-400">
                <Shield size={24} /> DeFi Saver Smart Wallet
            </h3>

            <p className="text-gray-400 text-sm mb-4">
                DSProxy detected. Your positions may be managed through this smart wallet.
            </p>

            <div className="flex items-center gap-4">
                <div className="bg-gray-950 px-3 py-1.5 rounded-lg border border-gray-800 font-mono text-sm text-gray-300">
                    {proxyAddress.slice(0, 6)}...{proxyAddress.slice(-4)}
                </div>

                <button
                    onClick={() => {
                        onSelectProxy(proxyAddress);
                        toast.success('Viewing Smart Wallet positions');
                    }}
                    className="text-sm bg-green-600/20 hover:bg-green-600/30 text-green-400 px-3 py-1.5 rounded-lg transition-colors"
                >
                    View Positions
                </button>
            </div>
        </div>
    );
}
