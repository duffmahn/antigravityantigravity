'use client';

import { useState, useEffect } from 'react';
import { Plus, Trash2, Eye, Wallet } from 'lucide-react';
import { toast } from 'sonner';

interface WatchlistProps {
    onSelectAddress: (address: string | null) => void;
    selectedAddress: string | null;
}

export function Watchlist({ onSelectAddress, selectedAddress }: WatchlistProps) {
    const [addresses, setAddresses] = useState<string[]>([]);
    const [newAddress, setNewAddress] = useState('');
    const [loading, setLoading] = useState(false);

    const fetchAddresses = async () => {
        try {
            const res = await fetch('/api/watchlist');
            const data = await res.json();
            setAddresses(data.addresses);
        } catch (error) {
            console.error('Failed to fetch watchlist', error);
        }
    };

    useEffect(() => {
        fetchAddresses();
    }, []);

    const addAddress = async () => {
        let trimmedAddress = newAddress.trim();
        if (!trimmedAddress.startsWith('0x')) {
            trimmedAddress = `0x${trimmedAddress}`;
        }

        const addressRegex = /^0x[a-fA-F0-9]{40}$/;
        if (!addressRegex.test(trimmedAddress)) {
            toast.error('Invalid Ethereum address');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/watchlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'add', address: trimmedAddress }),
            });
            const data = await res.json();
            setAddresses(data.addresses);
            setNewAddress('');
            toast.success('Address added to watchlist');
        } catch (error) {
            toast.error('Failed to add address');
        } finally {
            setLoading(false);
        }
    };

    const removeAddress = async (address: string) => {
        try {
            const res = await fetch('/api/watchlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'remove', address }),
            });
            const data = await res.json();
            setAddresses(data.addresses);
            if (selectedAddress === address) {
                onSelectAddress(null);
            }
            toast.success('Address removed');
        } catch (error) {
            toast.error('Failed to remove address');
        }
    };

    return (
        <div className="p-6 rounded-xl bg-gray-900 border border-gray-800 mb-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Eye size={20} className="text-blue-400" /> Watchlist
            </h3>

            <div className="flex gap-2 mb-4">
                <input
                    type="text"
                    placeholder="0x..."
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    className="flex-1 bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500"
                />
                <button
                    onClick={addAddress}
                    disabled={loading}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg transition-colors"
                >
                    <Plus size={20} />
                </button>
            </div>

            <div className="flex flex-wrap gap-2">
                <button
                    onClick={() => onSelectAddress(null)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border transition-colors ${selectedAddress === null
                        ? 'bg-blue-500/10 border-blue-500 text-blue-400'
                        : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
                        }`}
                >
                    <Wallet size={14} /> My Wallet
                </button>

                {addresses.map((addr) => (
                    <div
                        key={addr}
                        className={`group flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border transition-colors ${selectedAddress === addr
                            ? 'bg-purple-500/10 border-purple-500 text-purple-400'
                            : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700'
                            }`}
                    >
                        <button onClick={() => onSelectAddress(addr)} className="font-mono">
                            {addr.slice(0, 6)}...{addr.slice(-4)}
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                removeAddress(addr);
                            }}
                            className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity"
                        >
                            <Trash2 size={12} />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
