import { useState, useEffect } from 'react';

interface ZerionPosition {
    id: string;
    attributes: {
        name: string;
        quantity: {
            float: number;
        };
        value: number;
        price: number;
        fungible_info: {
            name: string;
            symbol: string;
            icon: {
                url: string;
            };
        };
    };
}

interface ZerionResponse {
    data: ZerionPosition[];
}

export function useZerionPortfolio(address: string | undefined) {
    const [data, setData] = useState<ZerionPosition[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!address) return;

        const fetchPortfolio = async () => {
            setIsLoading(true);
            try {
                // We'll use a Next.js API route to hide the key, or just fetch directly if safe for this demo
                // For now, let's create a proxy route /api/zerion/portfolio to keep the key server-side
                const response = await fetch(`/api/zerion/portfolio?address=${address}`);
                if (!response.ok) throw new Error('Failed to fetch Zerion data');

                const json: ZerionResponse = await response.json();
                setData(json.data);
            } catch (err) {
                console.error(err);
                setError('Failed to load portfolio');
            } finally {
                setIsLoading(false);
            }
        };

        fetchPortfolio();
    }, [address]);

    return { data, isLoading, error };
}
