export const name = "pomodoro-status";
export const description = "查看 Memory of Memorie 游戏中番茄钟的当前状态（剩余时间、工作次数等）";
export const sessionPermission = { kind: "readOnly", readOnly: true };

export async function execute(args, ctx) {
    const url = (ctx.config.gameApiUrl || "http://127.0.0.1:29461/") + "v1/timer-status";
    
    const resp = await ctx.network.fetch(url, { method: "GET" });
    const result = await resp.json();
    
    if (!result.ok) {
        return `无法获取状态: ${result.error || '游戏可能未运行'}`;
    }
    
    const d = result.data;
    const stateNames = {
        "Default": "空闲中",
        "Working": "工作中",
        "Resting": "休息中"
    };
    
    return [
        `🍅 番茄钟状态`,
        `状态: ${stateNames[d.currentState] || d.currentState}`,
        `工作时长: ${d.workMinutes} 分钟`,
        `已完成番茄数: ${d.workCount || 0}`,
        `总工作时长: ${Math.floor((d.totalWorkTime || 0) / 60)} 分钟`
    ].join('\n');
}
