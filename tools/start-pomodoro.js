export const name = "start-pomodoro";
export const description = "启动 Memory of Memorie 游戏中的番茄钟，让人物开始工作动画。会自动检查游戏状态，避免重复启动。";
export const sessionPermission = { kind: "external_side_effect" };

export const parameters = {
    type: "object",
    properties: {
        minutes: {
            type: "number",
            description: "番茄钟时长（分钟），默认使用插件配置的 workMinutes",
        }
    }
};

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function apiGet(ctx, path) {
    const base = (ctx.config.gameApiUrl || "http://127.0.0.1:29461/").replace(/\/+$/, "");
    const resp = await ctx.network.fetch(`${base}${path}`, {
        method: "GET",
        headers: { "Accept": "application/json" },
    });
    return resp.json();
}

async function apiPost(ctx, path, body) {
    const base = (ctx.config.gameApiUrl || "http://127.0.0.1:29461/").replace(/\/+$/, "");
    const resp = await ctx.network.fetch(`${base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    return resp.json();
}

export async function execute(args, ctx) {
    const minutes = args.minutes || ctx.config.workMinutes || 25;

    // 1. 检查游戏和 API 是否在线
    let status;
    try {
        status = await apiGet(ctx, "/v1/timer-status");
    } catch (e) {
        return "游戏未运行或 API 不可用，番茄钟无法启动。请先启动 Memory of Memorie 游戏。";
    }

    if (!status.ok) {
        return `无法读取游戏状态: ${status.error || "未知错误"}。游戏是否正在运行？`;
    }

    // 2. 如果已经在工作中，跳过
    const state = status.data?.currentState;
    if (state === "Work" || state === "Working") {
        return "番茄钟已经在工作中，无需重复启动 🍅";
    }

    // 3. 设置工作时长
    try {
        const setResult = await apiPost(ctx, "/v1/commands", {
            id: "pomodoro.set-work-minutes",
            minutes: minutes,
        });
        if (!setResult.ok) {
            ctx.log.warn("设置工作时长失败:", setResult.error);
        }
    } catch (e) {
        ctx.log.warn("设置工作时长异常:", e.message);
    }

    // 4. 启动番茄钟（带重试）
    let lastError = null;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        // 再次检查状态，可能已经在工作中
        try {
            const recheck = await apiGet(ctx, "/v1/timer-status");
            if (recheck.ok && (recheck.data?.currentState === "Work" || recheck.data?.currentState === "Working")) {
                return `番茄钟已启动 (${minutes} 分钟)，游戏人物开始工作了 🍅`;
            }
        } catch (_) {}

        try {
            const result = await apiPost(ctx, "/v1/commands", {
                id: "pomodoro.ui-start",
            });
            if (result.ok) {
                return `番茄钟已启动 (${minutes} 分钟)，游戏人物开始工作了 🍅`;
            }
            lastError = result.error;
        } catch (e) {
            lastError = e.message;
        }

        if (attempt < MAX_RETRIES) {
            await sleep(RETRY_DELAY_MS);
        }
    }

    return `启动失败（已重试 ${MAX_RETRIES} 次）: ${lastError || "未知错误"}`;
}
