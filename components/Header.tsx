'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import Link from 'next/link';

export function Header() {
    return (
        <header className="flex items-center justify-between p-4 border-b border-gray-800 bg-gray-950/50 backdrop-blur-sm sticky top-0 z-50">
            <div className="flex items-center gap-6">
                <Link href="/" className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
                    DeFi Manager
                </Link>
                <nav className="hidden md:flex items-center gap-4 text-sm text-gray-400">
                    <Link href="/dashboard" className="hover:text-white transition-colors">Dashboard</Link>
                    <Link href="/analytics" className="hover:text-white transition-colors">Analytics</Link>
                    <Link href="/strategies" className="hover:text-white transition-colors">Strategies</Link>
                </nav>
            </div>
            <ConnectButton />
        </header>
    );
}
