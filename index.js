/**
 * Memory of Memorie Pomodoro Bridge
 *
 * 将 Hana Agent 的工作节奏与 Memory of Memorie 游戏番茄钟自动同步。
 *
 * 双轨机制:
 * 1. EventBus 自动检测: 监听会话活动事件，自动启动/停止番茄钟
 * 2. Skill 显式调用: 通过 SKILL.md 指示 Hana 在工作开始/结束时显式调用工具
 *
 * 泛化支持: 本插件提供标准 HTTP API，与 Chizer77 的 Codex Bridge 兼容，
 * 也可用于 Codex、Claude Code、OpenCode 的 hooks 集成。
 */

const COOLDOWN_MS = 5000; // 无活动冷却时间（停止番茄钟前等待）
const DEBOUNCE_MS = 2000; // 防抖：首次活动后等待确认再启动

export default class Plugin {
    /** @type {ReturnType<typeof setTimeout> | null} */
    #stopTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    #startTimer = null;
    /** @type {boolean} */
    #pomodoroActive = false;
    /** @type {Function[]} */
    #unsubscribers = [];

    async onload() {
        const ctx = this.ctx;

        this.register(() => {
            this.#cleanup();
        });

        // 尝试通过 EventBus 监听会话活动
        this.#setupAutoSync(ctx);

        ctx.log.info("Memory Of Memorie Pomodoro v1.0.0 已加载");
        ctx.log.info(`游戏 API: ${ctx.config.gameApiUrl || "http://127.0.0.1:29461/"}`);
        ctx.log.info(`自动启动: ${ctx.config.enableAutoStart !== false ? "开启" : "关闭"}`);
    }

    async onunload() {
        this.ctx.log.info("Memory Of Memorie Pomodoro 已卸载");
        this.#cleanup();
    }

    #cleanup() {
        if (this.#stopTimer) { clearTimeout(this.#stopTimer); this.#stopTimer = null; }
        if (this.#startTimer) { clearTimeout(this.#startTimer); this.#startTimer = null; }
        for (const unsub of this.#unsubscribers) {
            try { unsub(); } catch (_) {}
        }
        this.#unsubscribers = [];
    }

    #setupAutoSync(ctx) {
        if (ctx.config.enableAutoStart === false && ctx.config.enableAutoStop === false) {
            ctx.log.info("自动同步已关闭（配置中 enableAutoStart 和 enableAutoStop 均为 false）");
            return;
        }

        // 方案 A: 监听 usage 事件（模型/工具调用发生时）
        // 当 Hana 开始处理请求时，usage 事件会触发
        try {
            const unsubUsage = ctx.bus.subscribe("usage:record", (entry) => {
                this.#onActivity(ctx);
            });
            this.#unsubscribers.push(unsubUsage);
            ctx.log.info("已订阅 usage:record 事件用于自动检测");
        } catch (e) {
            ctx.log.info("usage:record 事件不可用:", e.message);
        }

        // 方案 B: 监听 session 消息事件
        // 当用户在任意会话中发送消息时触发
        try {
            const unsubSession = ctx.bus.subscribe("session:message", (event) => {
                // 用户消息 -> 启动番茄钟
                if (event?.role === "user" || event?.source === "user") {
                    this.#onUserMessage(ctx);
                }
            });
            this.#unsubscribers.push(unsubSession);
            ctx.log.info("已订阅 session:message 事件");
        } catch (e) {
            ctx.log.info("session:message 事件不可用:", e.message);
        }

        // 方案 C: 监听 session activity 事件（更通用的活动检测）
        try {
            const unsubActivity = ctx.bus.subscribe("session:activity", (event) => {
                this.#onActivity(ctx);
            });
            this.#unsubscribers.push(unsubActivity);
            ctx.log.info("已订阅 session:activity 事件");
        } catch (e) {
            ctx.log.info("session:activity 事件不可用:", e.message);
        }

        // 方案 D: 监听 agent activity 事件
        try {
            const unsubAgent = ctx.bus.subscribe("agent:activity", (event) => {
                const type = event?.type || event?.kind;
                if (type === "start" || type === "turn.start" || type === "working") {
                    this.#onActivity(ctx);
                } else if (type === "stop" || type === "turn.end" || type === "idle") {
                    this.#onIdle(ctx);
                }
            });
            this.#unsubscribers.push(unsubAgent);
            ctx.log.info("已订阅 agent:activity 事件");
        } catch (e) {
            ctx.log.info("agent:activity 事件不可用:", e.message);
        }
    }

    /**
     * 用户发送消息 -> 准备启动番茄钟
     */
    #onUserMessage(ctx) {
        if (ctx.config.enableAutoStart === false) return;
        this.#scheduleStart(ctx);
    }

    /**
     * 检测到活动 -> 启动番茄钟（带防抖）
     */
    #onActivity(ctx) {
        if (ctx.config.enableAutoStart === false) return;
        this.#scheduleStart(ctx);
        // 活动持续中，取消待处理的停止计时器
        if (this.#stopTimer) {
            clearTimeout(this.#stopTimer);
            this.#stopTimer = null;
        }
    }

    /**
     * 检测到空闲 -> 冷却后停止番茄钟
     */
    #onIdle(ctx) {
        if (ctx.config.enableAutoStop === false) return;
        if (this.#stopTimer) clearTimeout(this.#stopTimer);
        this.#stopTimer = setTimeout(() => {
            this.#doStop(ctx);
        }, COOLDOWN_MS);
    }

    #scheduleStart(ctx) {
        if (this.#pomodoroActive) return;
        if (this.#startTimer) clearTimeout(this.#startTimer);
        this.#startTimer = setTimeout(() => {
            this.#doStart(ctx);
        }, DEBOUNCE_MS);
    }

    async #doStart(ctx) {
        if (this.#pomodoroActive) return;
        this.#pomodoroActive = true;

        const base = (ctx.config.gameApiUrl || "http://127.0.0.1:29461/").replace(/\/+$/, "");
        const minutes = ctx.config.workMinutes || 25;

        try {
            // 检查状态
            const statusResp = await ctx.network.fetch(`${base}/v1/timer-status`, {
                method: "GET",
                headers: { "Accept": "application/json" },
            });
            const status = await statusResp.json();
            if (status.ok && (status.data?.currentState === "Work" || status.data?.currentState === "Working")) {
                ctx.log.info("番茄钟已在工作中，跳过自动启动");
                return;
            }
        } catch (e) {
            // 游戏未运行，静默跳过
            this.#pomodoroActive = false;
            return;
        }

        try {
            // 设置工作时长
            await ctx.network.fetch(`${base}/v1/commands`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: "pomodoro.set-work-minutes", minutes }),
            });
        } catch (_) {}

        try {
            const resultResp = await ctx.network.fetch(`${base}/v1/commands`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: "pomodoro.ui-start" }),
            });
            const result = await resultResp.json();
            if (result.ok) {
                ctx.log.info(`🍅 番茄钟自动启动 (${minutes} 分钟)`);
            }
        } catch (e) {
            ctx.log.info("自动启动番茄钟失败（游戏可能未运行）:", e.message);
            this.#pomodoroActive = false;
        }
    }

    async #doStop(ctx) {
        if (!this.#pomodoroActive) return;

        const base = (ctx.config.gameApiUrl || "http://127.0.0.1:29461/").replace(/\/+$/, "");

        try {
            // 检查状态：只有非 Default 状态才需要停止
            const statusResp = await ctx.network.fetch(`${base}/v1/timer-status`, {
                method: "GET",
                headers: { "Accept": "application/json" },
            });
            const status = await statusResp.json();
            if (!status.ok || status.data?.currentState === "Default") {
                this.#pomodoroActive = false;
                return;
            }
        } catch (_) {
            this.#pomodoroActive = false;
            return;
        }

        try {
            const resultResp = await ctx.network.fetch(`${base}/v1/commands`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: "pomodoro.ui-stop" }),
            });
            const result = await resultResp.json();
            if (result.ok) {
                ctx.log.info("⏹ 番茄钟自动停止");
            }
        } catch (e) {
            ctx.log.info("自动停止番茄钟失败:", e.message);
        }

        this.#pomodoroActive = false;
    }

    /**
     * 注册清理回调
     */
    register(fn) {
        if (typeof fn !== "function") return;
        this.#unsubscribers.push(fn);
    }
}
