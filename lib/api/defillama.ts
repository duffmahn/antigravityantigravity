const API_KEY = process.env.DEFI_LLAMA_API_KEY;
const BASE_URL = API_KEY
    ? `https://pro-api.llama.fi/${API_KEY}`
    : 'https://api.llama.fi';

export async function fetchProtocolTVL(protocol: string) {
    try {
        const response = await fetch(`${BASE_URL}/protocol/${protocol}`);
        if (!response.ok) throw new Error('Failed to fetch TVL');
        return await response.json();
    } catch (error) {
        console.error('Error fetching protocol TVL:', error);
        return null;
    }
}

export async function fetchChainTVL(chain: string) {
    try {
        const response = await fetch(`${BASE_URL}/v2/historicalChainTvl/${chain}`);
        if (!response.ok) throw new Error('Failed to fetch Chain TVL');
        return await response.json();
    } catch (error) {
        console.error('Error fetching chain TVL:', error);
        return null;
    }
}

export async function fetchStablecoinMarketCap() {
    try {
        const response = await fetch(`${BASE_URL}/stablecoins?includePrices=true`);
        if (!response.ok) throw new Error('Failed to fetch Stablecoins');
        return await response.json();
    } catch (error) {
        console.error('Error fetching stablecoins:', error);
        return null;
    }
}

export async function fetchPools() {
    try {
        // Using the public yields API as it's separate from the main API
        const response = await fetch('https://yields.llama.fi/pools');
        if (!response.ok) throw new Error('Failed to fetch Pools');
        return await response.json();
    } catch (error) {
        console.error('Error fetching pools:', error);
        return null;
    }
}

export async function fetchPoolChart(poolId: string) {
    try {
        const response = await fetch(`https://yields.llama.fi/chart/${poolId}`);
        if (!response.ok) throw new Error('Failed to fetch Pool Chart');
        return await response.json();
    } catch (error) {
        console.error('Error fetching pool chart:', error);
        return null;
    }
}
