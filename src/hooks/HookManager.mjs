export class HookManager {
    constructor() {
        this.hooks = [];
    }

    register(hook) {
        this.hooks.push(hook);
        console.log(`🪝 Hook Registered: ${hook.name}`);
    }

    async trigger(event, context) {
        for (const hook of this.hooks) {
            if (hook[event]) {
                await hook[event](context);
            }
        }
    }
}
