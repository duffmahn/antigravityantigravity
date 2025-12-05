'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { Bell, Search, Command } from 'lucide-react';

export function TopBar() {
    return (
        <div className="h-16 border-b border-gray-800 bg-gray-950/80 backdrop-blur-md sticky top-0 z-40 flex items-center justify-between px-6 ml-64">
            <div className="flex items-center gap-4 flex-1">
                <div className="relative w-96 group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-blue-400 transition-colors" size={16} />
                    <input
                        type="text"
                        placeholder="Search assets, pools, or addresses..."
                        className="w-full bg-gray-900/50 border border-gray-800 rounded-lg pl-10 pr-4 py-2 text-sm text-gray-300 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        <Command size={12} className="text-gray-600" />
                        <span className="text-xs text-gray-600 font-mono">K</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-4">
                <button className="relative p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
                    <Bell size={20} />
                    <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-gray-950" />
                </button>

                <div className="h-6 w-px bg-gray-800" />

                <ConnectButton.Custom>
                    {({ account, chain, openAccountModal, openChainModal, mounted }) => {
                        const ready = mounted;
                        const connected = ready && account && chain;

                        return (
                            <div
                                {...(!ready && {
                                    'aria-hidden': true,
                                    'style': {
                                        opacity: 0,
                                        pointerEvents: 'none',
                                        userSelect: 'none',
                                    },
                                })}
                            >
                                {(() => {
                                    if (!connected) {
                                        return (
                                            <button onClick={openAccountModal} type="button" className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-lg shadow-blue-500/20">
                                                Connect Wallet
                                            </button>
                                        );
                                    }
                                    return (
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={openChainModal}
                                                className="flex items-center gap-2 bg-gray-900 border border-gray-800 px-3 py-1.5 rounded-lg text-sm font-medium hover:border-gray-700 transition-colors"
                                            >
                                                {chain.hasIcon && (
                                                    <div style={{ background: chain.iconBackground, width: 20, height: 20, borderRadius: 999, overflow: 'hidden', marginRight: 4 }}>
                                                        {chain.iconUrl && (
                                                            <img alt={chain.name ?? 'Chain icon'} src={chain.iconUrl} style={{ width: 20, height: 20 }} />
                                                        )}
                                                    </div>
                                                )}
                                                {chain.name}
                                            </button>
                                            <button onClick={openAccountModal} type="button" className="bg-gray-900 border border-gray-800 px-3 py-1.5 rounded-lg text-sm font-mono hover:border-gray-700 transition-colors">
                                                {account.displayName}
                                                {account.displayBalance ? ` (${account.displayBalance})` : ''}
                                            </button>
                                        </div>
                                    );
                                })()}
                            </div>
                        );
                    }}
                </ConnectButton.Custom>
            </div>
        </div>
    );
}
