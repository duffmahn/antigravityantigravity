export async function fetchDuneQuery(queryId: string) {
    const apiKey = process.env.DUNE_API_KEY;
    if (!apiKey) {
        console.warn('Dune API Key is missing');
        return null;
    }

    try {
        const response = await fetch(`https://api.dune.com/api/v1/query/${queryId}/results`, {
            headers: {
                'X-Dune-API-Key': apiKey,
            },
        });
        if (!response.ok) throw new Error('Failed to fetch Dune query');
        return await response.json();
    } catch (error) {
        console.error('Error fetching Dune query:', error);
        return null;
    }
}
