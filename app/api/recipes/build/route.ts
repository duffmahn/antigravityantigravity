import { NextResponse } from 'next/server';
import { RecipeManager } from '@/scripts/recipes/RecipeManager.mjs';
import { registerChameleon } from '@/scripts/recipes/chameleon.mjs';
import { registerAccumulator } from '@/scripts/recipes/accumulator.mjs';
import { registerYieldFarmer } from '@/scripts/recipes/yield_farmer.mjs';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { recipeName, params, userAddress } = body;

        if (!recipeName || !params || !userAddress) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        console.log(`API: Building recipe '${recipeName}' for ${userAddress}`);

        const manager = new RecipeManager('SIMULATION'); // Mode doesn't matter for build, but we need instance

        // Register all available recipes
        registerChameleon(manager);
        registerAccumulator(manager);
        registerYieldFarmer(manager);

        // Build the transaction list
        const transactions = await manager.buildRecipe(recipeName, { ...params, userAddress });

        return NextResponse.json({ transactions });

    } catch (error: any) {
        console.error("Recipe Build Failed:", error);
        return NextResponse.json({ error: error.message || 'Failed to build recipe' }, { status: 500 });
    }
}
