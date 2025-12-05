import { spawn } from 'child_process';
import chalk from 'chalk'; // We'll need to install chalk or just use ANSI codes if we want to avoid deps. Let's use ANSI codes for simplicity.

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';

console.log(`${BOLD}🕵️  DeFi Position Manager - Autonomous Auditor${RESET}\n`);

async function runStep(name, command, args) {
    process.stdout.write(`${YELLOW}⏳ ${name}...${RESET}`);

    return new Promise((resolve) => {
        const start = Date.now();
        const child = spawn(command, args, { stdio: 'pipe', shell: true });

        let output = '';
        let errorOutput = '';

        child.stdout.on('data', (data) => { output += data.toString(); });
        child.stderr.on('data', (data) => { errorOutput += data.toString(); });

        child.on('close', (code) => {
            const duration = ((Date.now() - start) / 1000).toFixed(2);
            // Clear the current line
            process.stdout.clearLine(0);
            process.stdout.cursorTo(0);

            if (code === 0) {
                console.log(`${GREEN}✅ ${name} Passed${RESET} (${duration}s)`);
                resolve({ success: true, output });
            } else {
                console.log(`${RED}❌ ${name} Failed${RESET} (${duration}s)`);
                console.log(`\n${BOLD}Error Details:${RESET}`);
                console.log(output);
                console.log(errorOutput);
                resolve({ success: false, output: output + errorOutput });
            }
        });
    });
}

async function runAudit() {
    let passed = 0;
    let failed = 0;

    // 1. Type Check
    const typeCheck = await runStep('Type Check', 'npx', ['tsc', '--noEmit']);
    typeCheck.success ? passed++ : failed++;

    // 2. Lint Check
    const lintCheck = await runStep('Lint Check', 'npm', ['run', 'lint']);
    lintCheck.success ? passed++ : failed++;

    // 3. Build Check (Dry Run)
    // We skip full build for speed, but checking if we CAN build is good.
    // Let's run a build but maybe we can just rely on type check + lint for "fast" iteration.
    // User asked for "design build test iterate faster", so a full build might be too slow (1-2 mins).
    // Let's keep it optional or just rely on the first two for the "fast" loop.
    // Actually, let's include it but warn it takes time.
    const buildCheck = await runStep('Build Verification', 'npm', ['run', 'build']);
    buildCheck.success ? passed++ : failed++;

    console.log(`\n${BOLD}Audit Summary:${RESET}`);
    console.log(`Tests Passed: ${GREEN}${passed}${RESET}`);
    console.log(`Tests Failed: ${failed > 0 ? RED : GREEN}${failed}${RESET}`);

    if (failed === 0) {
        console.log(`\n${GREEN}${BOLD}✨ All systems operational. Ready to deploy.${RESET}`);
        process.exit(0);
    } else {
        console.log(`\n${RED}${BOLD}⚠️  Issues detected. Please fix before proceeding.${RESET}`);
        process.exit(1);
    }
}

runAudit();
