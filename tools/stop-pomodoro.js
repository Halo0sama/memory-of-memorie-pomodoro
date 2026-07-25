export const name = "stop-pomodoro";
export const description = "停止 Memory of Memorie 游戏中的番茄钟，让人物停止工作进入休息状态。只在番茄钟运行中时有效。";
export const sessionPermission = { kind: "external_side_effect" };

export const parameters = {
    type: "object",
    properties: {},
};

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
    // 1. 检查游戏状态
    let status;
    try {
        status = await apiGet(ctx, "/v1/timer-status");
    } catch (e) {
        return "游戏未运行或 API 不可用。";
    }

    if (!status.ok) {
        return "游戏未运行或 API 不可用，无需停止。";
    }

    // 2. 如果已经是空闲状态，跳过
    const state = status.data?.currentState;
    if (state === "Default") {
        return "番茄钟当前空闲中，无需停止。";
    }

    // 3. 停止
    try {
        const result = await apiPost(ctx, "/v1/commands", {
            id: "pomodoro.ui-stop",
        });
        if (result.ok) {
            return "番茄钟已停止，游戏人物休息了 ⏹";
        }
        return `停止失败: ${result.error || "未知错误"}`;
    } catch (e) {
        return `停止请求失败: ${e.message}`;
    }
}
