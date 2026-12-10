/**
 * Module client interactif du minuteur Focus (Vanilla TypeScript, 0 framework, 0 CDN).
 * Respect strict des Principes I, III, V et VII de la Constitution.
 */
export const POMODORO_PRESETS = {
    CLASSIC: {
        work: 25 * 60,
        shortBreak: 5 * 60,
        longBreak: 15 * 60,
    },
    INTENSIVE: {
        work: 50 * 60,
        shortBreak: 10 * 60,
        longBreak: 20 * 60,
    },
    DEEP: {
        work: 90 * 60,
        shortBreak: 15 * 60,
        longBreak: 30 * 60,
    },
};
/**
 * Formate un nombre de secondes sous la forme HH:MM:SS.
 */
export function formatTimeHHMMSS(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
/**
 * Formate un nombre de secondes sous la forme MM:SS.
 */
export function formatTimeMMSS(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
/**
 * Formate une durée d'effort en texte complet "X h YY min ZZ s".
 */
export function formatDurationText(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    return `${h} h ${String(m).padStart(2, "0")} min ${String(s).padStart(2, "0")} s`;
}
/**
 * Vérifie si la touche Espace doit basculer pause/reprise ou être laissée au champ de texte.
 */
export function shouldHandleSpaceShortcut(targetTagName) {
    if (!targetTagName) {
        return true;
    }
    const tag = targetTagName.toUpperCase();
    return tag !== "TEXTAREA" && tag !== "INPUT";
}
/**
 * Calcule la durée de travail nette cumulée avec dérive temporelle strictement égale à zéro (SC-001).
 */
export function getElapsedWorkSeconds(state, nowMs = Date.now()) {
    if ((state.state === "FOCUS_RUNNING" || state.state === "POMO_WORK_RUNNING") && state.currentSegmentStartTime !== null) {
        const elapsed = Math.max(0, Math.floor((nowMs - state.currentSegmentStartTime) / 1000));
        return state.workAccumulatedSeconds + elapsed;
    }
    return state.workAccumulatedSeconds;
}
/**
 * Calcule la durée de pause cumulée avec dérive temporelle strictement égale à zéro (SC-002).
 */
export function getElapsedBreakSeconds(state, nowMs = Date.now()) {
    if ((state.state === "BREAK_RUNNING" || state.state === "POMO_BREAK_SHORT" || state.state === "POMO_BREAK_LONG") &&
        state.currentSegmentStartTime !== null) {
        const elapsed = Math.max(0, Math.floor((nowMs - state.currentSegmentStartTime) / 1000));
        return state.breakAccumulatedSeconds + elapsed;
    }
    return state.breakAccumulatedSeconds;
}
/**
 * Calcule le temps restant en secondes dans la phase Pomodoro active.
 */
export function getPomodoroPhaseRemainingSeconds(state, nowMs = Date.now()) {
    if (!state.pomodoroCycle) {
        return 0;
    }
    const cycle = state.pomodoroCycle;
    if ((state.state === "POMO_WORK_RUNNING" ||
        state.state === "POMO_BREAK_SHORT" ||
        state.state === "POMO_BREAK_LONG") &&
        cycle.phaseSegmentStartTime !== null) {
        const currentSegment = Math.max(0, Math.floor((nowMs - cycle.phaseSegmentStartTime) / 1000));
        const totalElapsed = cycle.phaseElapsedSeconds + currentSegment;
        return Math.max(0, cycle.phaseTargetSeconds - totalElapsed);
    }
    return Math.max(0, cycle.phaseTargetSeconds - cycle.phaseElapsedSeconds);
}
/**
 * Matrice de transitions déterministe de la machine à états finis.
 */
export function transitionFocusState(state, event, nowMs = Date.now()) {
    const currentNow = "nowMs" in event && typeof event.nowMs === "number" ? event.nowMs : nowMs;
    switch (event.type) {
        case "START_CLASSIC": {
            return {
                ...state,
                mode: "CLASSIC",
                state: "FOCUS_RUNNING",
                currentSegmentStartTime: currentNow,
                lastUpdatedAt: currentNow,
            };
        }
        case "START_POMODORO": {
            const preset = event.config?.preset ?? "CLASSIC";
            const presetValues = preset !== "CUSTOM" ? POMODORO_PRESETS[preset] : POMODORO_PRESETS.CLASSIC;
            const workDurationSeconds = event.config?.workDurationSeconds ?? presetValues.work;
            const shortBreakDurationSeconds = event.config?.shortBreakDurationSeconds ?? presetValues.shortBreak;
            const longBreakDurationSeconds = event.config?.longBreakDurationSeconds ?? presetValues.longBreak;
            const cyclesBeforeLongBreak = event.config?.cyclesBeforeLongBreak ?? 4;
            const autoTransitions = event.config?.autoTransitions ?? false;
            const soundEnabled = event.config?.soundEnabled ?? true;
            const config = {
                preset,
                workDurationSeconds,
                shortBreakDurationSeconds,
                longBreakDurationSeconds,
                cyclesBeforeLongBreak,
                autoTransitions,
                soundEnabled,
            };
            const cycleState = {
                currentCycle: 1,
                completedCycles: 0,
                currentPhase: "WORK",
                phaseTargetSeconds: workDurationSeconds,
                phaseElapsedSeconds: 0,
                phaseSegmentStartTime: currentNow,
            };
            return {
                ...state,
                mode: "POMODORO",
                state: "POMO_WORK_RUNNING",
                pomodoroConfig: config,
                pomodoroCycle: cycleState,
                currentSegmentStartTime: currentNow,
                lastUpdatedAt: currentNow,
            };
        }
        case "PAUSE_TOGGLE": {
            if (state.state === "FOCUS_RUNNING") {
                const elapsed = state.currentSegmentStartTime !== null
                    ? Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000))
                    : 0;
                return {
                    ...state,
                    state: "PAUSED_MANUAL",
                    workAccumulatedSeconds: state.workAccumulatedSeconds + elapsed,
                    currentSegmentStartTime: null,
                    lastUpdatedAt: currentNow,
                };
            }
            else if (state.state === "PAUSED_MANUAL") {
                return {
                    ...state,
                    state: "FOCUS_RUNNING",
                    currentSegmentStartTime: currentNow,
                    lastUpdatedAt: currentNow,
                };
            }
            else if (state.state === "POMO_WORK_RUNNING") {
                const elapsed = state.currentSegmentStartTime !== null
                    ? Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000))
                    : 0;
                const cycle = state.pomodoroCycle;
                return {
                    ...state,
                    state: "POMO_WORK_PAUSED",
                    workAccumulatedSeconds: state.workAccumulatedSeconds + elapsed,
                    currentSegmentStartTime: null,
                    pomodoroCycle: cycle
                        ? {
                            ...cycle,
                            phaseElapsedSeconds: cycle.phaseElapsedSeconds + elapsed,
                            phaseSegmentStartTime: null,
                        }
                        : undefined,
                    lastUpdatedAt: currentNow,
                };
            }
            else if (state.state === "POMO_WORK_PAUSED") {
                const cycle = state.pomodoroCycle;
                return {
                    ...state,
                    state: "POMO_WORK_RUNNING",
                    currentSegmentStartTime: currentNow,
                    pomodoroCycle: cycle
                        ? {
                            ...cycle,
                            phaseSegmentStartTime: currentNow,
                        }
                        : undefined,
                    lastUpdatedAt: currentNow,
                };
            }
            return state;
        }
        case "TICK": {
            if (state.mode !== "POMODORO" || !state.pomodoroCycle || !state.pomodoroConfig) {
                return state;
            }
            const cycle = state.pomodoroCycle;
            const cfg = state.pomodoroConfig;
            if (state.state === "POMO_WORK_RUNNING") {
                const remaining = getPomodoroPhaseRemainingSeconds(state, currentNow);
                if (remaining <= 0) {
                    const workElapsed = state.currentSegmentStartTime !== null
                        ? Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000))
                        : 0;
                    const newWorkAcc = state.workAccumulatedSeconds + workElapsed;
                    const newCompletedCycles = cycle.completedCycles + 1;
                    const isLongBreak = cycle.currentCycle % cfg.cyclesBeforeLongBreak === 0;
                    const nextPhase = isLongBreak ? "LONG_BREAK" : "SHORT_BREAK";
                    const nextTargetSeconds = isLongBreak ? cfg.longBreakDurationSeconds : cfg.shortBreakDurationSeconds;
                    if (cfg.autoTransitions) {
                        return {
                            ...state,
                            state: isLongBreak ? "POMO_BREAK_LONG" : "POMO_BREAK_SHORT",
                            workAccumulatedSeconds: newWorkAcc,
                            currentSegmentStartTime: currentNow,
                            pomodoroCycle: {
                                ...cycle,
                                completedCycles: newCompletedCycles,
                                currentPhase: nextPhase,
                                phaseTargetSeconds: nextTargetSeconds,
                                phaseElapsedSeconds: 0,
                                phaseSegmentStartTime: currentNow,
                            },
                            lastUpdatedAt: currentNow,
                        };
                    }
                    else {
                        return {
                            ...state,
                            state: "PHASE_AWAITING_BREAK",
                            workAccumulatedSeconds: newWorkAcc,
                            currentSegmentStartTime: null,
                            pomodoroCycle: {
                                ...cycle,
                                completedCycles: newCompletedCycles,
                                currentPhase: nextPhase,
                                phaseTargetSeconds: nextTargetSeconds,
                                phaseElapsedSeconds: 0,
                                phaseSegmentStartTime: null,
                            },
                            lastUpdatedAt: currentNow,
                        };
                    }
                }
            }
            else if (state.state === "POMO_BREAK_SHORT" || state.state === "POMO_BREAK_LONG") {
                const remaining = getPomodoroPhaseRemainingSeconds(state, currentNow);
                if (remaining <= 0) {
                    const breakElapsed = state.currentSegmentStartTime !== null
                        ? Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000))
                        : 0;
                    const newBreakAcc = state.breakAccumulatedSeconds + breakElapsed;
                    const wasLongBreak = state.state === "POMO_BREAK_LONG";
                    const nextCycleNum = wasLongBreak ? 1 : cycle.currentCycle + 1;
                    if (cfg.autoTransitions) {
                        return {
                            ...state,
                            state: "POMO_WORK_RUNNING",
                            breakAccumulatedSeconds: newBreakAcc,
                            currentSegmentStartTime: currentNow,
                            pomodoroCycle: {
                                ...cycle,
                                currentCycle: nextCycleNum,
                                currentPhase: "WORK",
                                phaseTargetSeconds: cfg.workDurationSeconds,
                                phaseElapsedSeconds: 0,
                                phaseSegmentStartTime: currentNow,
                            },
                            lastUpdatedAt: currentNow,
                        };
                    }
                    else {
                        return {
                            ...state,
                            state: "PHASE_AWAITING_WORK",
                            breakAccumulatedSeconds: newBreakAcc,
                            currentSegmentStartTime: null,
                            pomodoroCycle: {
                                ...cycle,
                                currentCycle: nextCycleNum,
                                currentPhase: "WORK",
                                phaseTargetSeconds: cfg.workDurationSeconds,
                                phaseElapsedSeconds: 0,
                                phaseSegmentStartTime: null,
                            },
                            lastUpdatedAt: currentNow,
                        };
                    }
                }
            }
            return state;
        }
        case "START_BREAK": {
            if (state.state !== "PHASE_AWAITING_BREAK" || !state.pomodoroCycle) {
                return state;
            }
            const cycle = state.pomodoroCycle;
            const isLongBreak = cycle.currentPhase === "LONG_BREAK";
            return {
                ...state,
                state: isLongBreak ? "POMO_BREAK_LONG" : "POMO_BREAK_SHORT",
                currentSegmentStartTime: currentNow,
                pomodoroCycle: {
                    ...cycle,
                    phaseSegmentStartTime: currentNow,
                },
                lastUpdatedAt: currentNow,
            };
        }
        case "START_NEXT_CYCLE": {
            if (state.state !== "PHASE_AWAITING_WORK" || !state.pomodoroCycle) {
                return state;
            }
            const cycle = state.pomodoroCycle;
            return {
                ...state,
                state: "POMO_WORK_RUNNING",
                currentSegmentStartTime: currentNow,
                pomodoroCycle: {
                    ...cycle,
                    phaseSegmentStartTime: currentNow,
                },
                lastUpdatedAt: currentNow,
            };
        }
        case "TAKE_BREAK": {
            let workAcc = state.workAccumulatedSeconds;
            if (state.state === "FOCUS_RUNNING" && state.currentSegmentStartTime !== null) {
                workAcc += Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000));
            }
            return {
                ...state,
                state: "BREAK_RUNNING",
                workAccumulatedSeconds: workAcc,
                currentSegmentStartTime: currentNow,
                lastUpdatedAt: currentNow,
            };
        }
        case "RESUME_WORK": {
            let breakAcc = state.breakAccumulatedSeconds;
            if (state.state === "BREAK_RUNNING" && state.currentSegmentStartTime !== null) {
                breakAcc += Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000));
            }
            return {
                ...state,
                state: "FOCUS_RUNNING",
                breakAccumulatedSeconds: breakAcc,
                currentSegmentStartTime: currentNow,
                lastUpdatedAt: currentNow,
            };
        }
        case "FINISH_SESSION":
        case "INTERRUPT_SESSION": {
            let workAcc = state.workAccumulatedSeconds;
            if ((state.state === "FOCUS_RUNNING" || state.state === "POMO_WORK_RUNNING") &&
                state.currentSegmentStartTime !== null) {
                workAcc += Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000));
            }
            let breakAcc = state.breakAccumulatedSeconds;
            if ((state.state === "BREAK_RUNNING" ||
                state.state === "POMO_BREAK_SHORT" ||
                state.state === "POMO_BREAK_LONG") &&
                state.currentSegmentStartTime !== null) {
                breakAcc += Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000));
            }
            return {
                ...state,
                state: "SESSION_REVIEW",
                workAccumulatedSeconds: workAcc,
                breakAccumulatedSeconds: breakAcc,
                currentSegmentStartTime: null,
                lastUpdatedAt: currentNow,
            };
        }
        case "FINISH_DAY": {
            let breakAcc = state.breakAccumulatedSeconds;
            if (state.state === "BREAK_RUNNING" && state.currentSegmentStartTime !== null) {
                breakAcc += Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000));
            }
            return {
                ...state,
                state: "SESSION_REVIEW",
                breakAccumulatedSeconds: breakAcc,
                currentSegmentStartTime: null,
                lastUpdatedAt: currentNow,
            };
        }
        case "TOGGLE_DEEP_FOCUS": {
            return {
                ...state,
                isDeepFocus: !state.isDeepFocus,
                lastUpdatedAt: currentNow,
            };
        }
        case "EXIT_DEEP_FOCUS": {
            return {
                ...state,
                isDeepFocus: false,
                lastUpdatedAt: currentNow,
            };
        }
        case "SUBMIT_SESSION":
        case "ABANDON_SESSION": {
            return state;
        }
        default:
            return state;
    }
}
/**
 * Valide et filtre défensivement un état restauré depuis localStorage.
 */
export function validateLocalFocusState(data, currentSkillId) {
    if (!data || typeof data !== "object") {
        return null;
    }
    const obj = data;
    if (typeof obj.sessionId !== "string" ||
        obj.sessionId.trim().length === 0 ||
        obj.skillId !== currentSkillId ||
        typeof obj.workAccumulatedSeconds !== "number" ||
        isNaN(obj.workAccumulatedSeconds) ||
        obj.workAccumulatedSeconds < 0 ||
        typeof obj.breakAccumulatedSeconds !== "number" ||
        isNaN(obj.breakAccumulatedSeconds) ||
        obj.breakAccumulatedSeconds < 0 ||
        typeof obj.lastUpdatedAt !== "number") {
        return null;
    }
    const validStates = [
        "FOCUS_RUNNING",
        "PAUSED_MANUAL",
        "BREAK_RUNNING",
        "SESSION_REVIEW",
        "POMO_WORK_RUNNING",
        "POMO_WORK_PAUSED",
        "POMO_BREAK_SHORT",
        "POMO_BREAK_LONG",
        "PHASE_AWAITING_BREAK",
        "PHASE_AWAITING_WORK",
    ];
    if (typeof obj.state !== "string" || !validStates.includes(obj.state)) {
        return null;
    }
    const currentSegmentStartTime = typeof obj.currentSegmentStartTime === "number" && !isNaN(obj.currentSegmentStartTime)
        ? obj.currentSegmentStartTime
        : null;
    const mode = obj.mode === "POMODORO" ? "POMODORO" : "CLASSIC";
    let pomodoroConfig = undefined;
    if (obj.pomodoroConfig && typeof obj.pomodoroConfig === "object") {
        const c = obj.pomodoroConfig;
        pomodoroConfig = {
            preset: typeof c.preset === "string" ? c.preset : "CLASSIC",
            workDurationSeconds: Number(c.workDurationSeconds) || 25 * 60,
            shortBreakDurationSeconds: Number(c.shortBreakDurationSeconds) || 5 * 60,
            longBreakDurationSeconds: Number(c.longBreakDurationSeconds) || 15 * 60,
            cyclesBeforeLongBreak: Number(c.cyclesBeforeLongBreak) || 4,
            autoTransitions: Boolean(c.autoTransitions),
            soundEnabled: c.soundEnabled !== false,
        };
    }
    let pomodoroCycle = undefined;
    if (obj.pomodoroCycle && typeof obj.pomodoroCycle === "object") {
        const cyc = obj.pomodoroCycle;
        pomodoroCycle = {
            currentCycle: Number(cyc.currentCycle) || 1,
            completedCycles: Number(cyc.completedCycles) || 0,
            currentPhase: cyc.currentPhase || "WORK",
            phaseTargetSeconds: Number(cyc.phaseTargetSeconds) || 25 * 60,
            phaseElapsedSeconds: Number(cyc.phaseElapsedSeconds) || 0,
            phaseSegmentStartTime: typeof cyc.phaseSegmentStartTime === "number" && !isNaN(cyc.phaseSegmentStartTime)
                ? cyc.phaseSegmentStartTime
                : null,
        };
    }
    return {
        sessionId: obj.sessionId,
        skillId: obj.skillId,
        mode,
        state: obj.state,
        workAccumulatedSeconds: Math.floor(obj.workAccumulatedSeconds),
        breakAccumulatedSeconds: Math.floor(obj.breakAccumulatedSeconds),
        currentSegmentStartTime,
        isDeepFocus: Boolean(obj.isDeepFocus),
        lastUpdatedAt: obj.lastUpdatedAt,
        pomodoroConfig,
        pomodoroCycle,
        lastSoundPlayedId: typeof obj.lastSoundPlayedId === "string" ? obj.lastSoundPlayedId : null,
    };
}
/**
 * Génère un identifiant UUID v4 valide même hors contexte sécurisé HTTPS.
 */
export function generateClientSessionId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        crypto.getRandomValues(bytes);
    }
    else {
        for (let i = 0; i < 16; i += 1) {
            bytes[i] = Math.floor(Math.random() * 256);
        }
    }
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
/**
 * Fabrique de machine à états pour tests unitaires et exécution client.
 */
export function createFocusMachine(options) {
    const now = options.nowMs ?? Date.now();
    const sessionId = options.sessionId ?? generateClientSessionId();
    let state = {
        sessionId,
        skillId: options.skillId,
        mode: "CLASSIC",
        state: "FOCUS_RUNNING",
        workAccumulatedSeconds: 0,
        breakAccumulatedSeconds: 0,
        currentSegmentStartTime: now,
        isDeepFocus: false,
        lastUpdatedAt: now,
        ...options.initialState,
    };
    return {
        getState: () => ({ ...state }),
        setState: (newState) => {
            state = { ...newState };
        },
        send: (event) => {
            state = transitionFocusState(state, event);
            return { ...state };
        },
        getElapsedWorkSeconds: (nowMs = Date.now()) => getElapsedWorkSeconds(state, nowMs),
        getElapsedBreakSeconds: (nowMs = Date.now()) => getElapsedBreakSeconds(state, nowMs),
        getPomodoroPhaseRemainingSeconds: (nowMs = Date.now()) => getPomodoroPhaseRemainingSeconds(state, nowMs),
    };
}
// -------------------------------------------------------------
// Synthétiseur Web Audio API et Orchestration Client DOM
// -------------------------------------------------------------
function playChime(isLongBreak) {
    try {
        const AudioCtx = window.AudioContext ||
            window.webkitAudioContext;
        if (!AudioCtx) {
            return;
        }
        const ctx = new AudioCtx();
        const freqs = isLongBreak ? [440, 659.25, 880] : [440, 659.25];
        let startTime = ctx.currentTime + 0.05;
        for (const freq of freqs) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, startTime);
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.12, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.38);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(startTime);
            osc.stop(startTime + 0.42);
            startTime += 0.22;
        }
    }
    catch {
        // Audio non disponible ou bloqué
    }
}
function initFocusTimer() {
    const root = document.getElementById("focus-app");
    if (!root) {
        return;
    }
    const skillId = root.getAttribute("data-skill-id") || "";
    const skillName = root.getAttribute("data-skill-name") || "Compétence";
    const initialCumulSeconds = Number(root.getAttribute("data-current-total-seconds") || "0");
    const storageKey = `pawse_focus_${skillId}`;
    const leaderKey = `pawse_leader_${skillId}`;
    const tabId = generateClientSessionId();
    // Récupération ou initialisation résiliente de l'état (FR-012, FR-014)
    let initialState = null;
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
            const candidate = validateLocalFocusState(JSON.parse(raw), skillId);
            // Ne pas restaurer une séance courte déjà en bilan (< 60s, non enregistrable)
            if (candidate && !(candidate.state === "SESSION_REVIEW" && candidate.workAccumulatedSeconds < 60)) {
                initialState = candidate;
            }
            else {
                window.localStorage.removeItem(storageKey);
            }
        }
    }
    catch {
        window.localStorage.removeItem(storageKey);
    }
    const machine = createFocusMachine({
        skillId,
        nowMs: Date.now(),
        initialState: initialState || undefined,
    });
    // Sélecteurs d'éléments DOM
    const announcer = document.getElementById("focus-announcer");
    const screenFocus = document.getElementById("screen-focus");
    const screenBreak = document.getElementById("screen-break");
    const screenReview = document.getElementById("screen-review");
    const statusBadge = document.getElementById("focus-status-badge");
    const statusText = document.getElementById("focus-status-text");
    const focusCycleTag = document.getElementById("focus-cycle-tag");
    const btnToggleDeep = document.getElementById("btn-toggle-deep");
    const btnToggleMode = document.getElementById("btn-toggle-mode");
    const focusChronoDisplay = document.getElementById("focus-chrono-display");
    const btnPauseToggle = document.getElementById("btn-pause-toggle");
    const btnTakeBreak = document.getElementById("btn-take-break");
    const btnFinishFocus = document.getElementById("btn-finish-focus");
    const breakLabel = document.querySelector(".break-label");
    const breakMessage = document.querySelector(".break-message");
    const breakChronoDisplay = document.getElementById("break-chrono-display");
    const btnResumeWork = document.getElementById("btn-resume-work");
    const btnFinishDay = document.getElementById("btn-finish-day");
    // Panneau de configuration Pomodoro
    const pomodoroConfigPanel = document.getElementById("pomodoro-config-panel");
    const btnPresetClassic = document.getElementById("preset-btn-classic");
    const btnPresetIntensive = document.getElementById("preset-btn-intensive");
    const btnPresetDeep = document.getElementById("preset-btn-deep");
    const btnPresetCustom = document.getElementById("preset-btn-custom");
    const customDurationsRow = document.getElementById("custom-durations-row");
    const inputCustomWork = document.getElementById("input-custom-work");
    const inputCustomShort = document.getElementById("input-custom-short");
    const inputCustomLong = document.getElementById("input-custom-long");
    const inputCyclesCount = document.getElementById("input-cycles-count");
    const checkboxAutoTransition = document.getElementById("checkbox-auto-transition");
    const checkboxSound = document.getElementById("checkbox-sound");
    const btnStartPomodoroLaunch = document.getElementById("btn-start-pomodoro-launch");
    const btnSwitchToClassic = document.getElementById("btn-switch-to-classic");
    const reviewWarningShort = document.getElementById("review-warning-short");
    const formSaveFocus = document.getElementById("form-save-focus");
    const inputClientSessionId = document.getElementById("input-client-session-id");
    const inputDurationSeconds = document.getElementById("input-duration-seconds");
    const inputSessionMode = document.getElementById("input-session-mode");
    const inputPomodoroFormat = document.getElementById("input-pomodoro-format");
    const inputCompletedCycles = document.getElementById("input-completed-cycles");
    const inputTargetCycles = document.getElementById("input-target-cycles");
    const inputBreakDurationSeconds = document.getElementById("input-break-duration-seconds");
    const reviewDurationText = document.getElementById("review-duration-text");
    const reviewTotalText = document.getElementById("review-total-text");
    const reviewStatCycles = document.getElementById("review-stat-cycles");
    const reviewCyclesText = document.getElementById("review-cycles-text");
    const btnReviewResume = document.getElementById("btn-review-resume");
    const btnReviewAbandon = document.getElementById("btn-review-abandon");
    const btnAbandonFocus = document.getElementById("btn-abandon-focus");
    let previousAnnouncedState = null;
    let isSessionClosed = false;
    let tickCount = 0;
    let selectedPreset = "CLASSIC";
    function checkIsLeader() {
        const now = Date.now();
        try {
            const raw = window.localStorage.getItem(leaderKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.tabId === tabId) {
                    window.localStorage.setItem(leaderKey, JSON.stringify({ tabId, heartbeat: now }));
                    return true;
                }
                if (now - parsed.heartbeat < 1500) {
                    return false;
                }
            }
            window.localStorage.setItem(leaderKey, JSON.stringify({ tabId, heartbeat: now }));
            return true;
        }
        catch {
            return true;
        }
    }
    function persist() {
        if (isSessionClosed) {
            return;
        }
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(machine.getState()));
        }
        catch {
            // Ignorer si localStorage restreint
        }
    }
    function purge() {
        isSessionClosed = true;
        try {
            window.localStorage.removeItem(storageKey);
            window.localStorage.removeItem(leaderKey);
        }
        catch {
            // Ignorer
        }
    }
    function announceState(state, workSec) {
        if (!announcer || previousAnnouncedState === state) {
            return;
        }
        previousAnnouncedState = state;
        if (state === "FOCUS_RUNNING" || state === "POMO_WORK_RUNNING") {
            announcer.textContent = "Reprise du travail de concentration.";
        }
        else if (state === "PAUSED_MANUAL" || state === "POMO_WORK_PAUSED") {
            const minutes = Math.floor(workSec / 60);
            announcer.textContent = `Séance en pause manuelle. Temps de travail : ${minutes} minutes.`;
        }
        else if (state === "BREAK_RUNNING" || state === "POMO_BREAK_SHORT" || state === "POMO_BREAK_LONG") {
            announcer.textContent = "Pause structurée démarrée.";
        }
        else if (state === "PHASE_AWAITING_BREAK") {
            announcer.textContent = "Phase de travail terminée. En attente du démarrage de la pause.";
        }
        else if (state === "PHASE_AWAITING_WORK") {
            announcer.textContent = "Pause terminée. En attente de la reprise du travail.";
        }
        else if (state === "SESSION_REVIEW") {
            announcer.textContent = `Séance terminée. Durée totale de travail : ${formatDurationText(workSec)}. Récapitulatif affiché.`;
        }
    }
    function render() {
        const s = machine.getState();
        const workSec = machine.getElapsedWorkSeconds();
        const breakSec = machine.getElapsedBreakSeconds();
        // Gestion du mode Deep Focus
        if (s.isDeepFocus) {
            root?.classList.add("is-deep-focus");
            if (btnToggleDeep) {
                btnToggleDeep.textContent = "Quitter Deep Focus";
                btnToggleDeep.setAttribute("aria-label", "Quitter le mode Deep Focus");
            }
        }
        else {
            root?.classList.remove("is-deep-focus");
            if (btnToggleDeep) {
                btnToggleDeep.textContent = "Deep Focus";
                btnToggleDeep.setAttribute("aria-label", "Basculer en mode Deep Focus");
            }
        }
        // Bouton de bascule de mode
        if (btnToggleMode) {
            btnToggleMode.textContent = s.mode === "POMODORO" ? "Mode : Pomodoro" : "Mode : Libre";
        }
        // Gestion des écrans selon l'état de la machine
        if (s.state === "FOCUS_RUNNING" ||
            s.state === "PAUSED_MANUAL" ||
            s.state === "POMO_WORK_RUNNING" ||
            s.state === "POMO_WORK_PAUSED" ||
            s.state === "PHASE_AWAITING_BREAK") {
            screenFocus?.classList.remove("hidden");
            screenBreak?.classList.add("hidden");
            screenReview?.classList.add("hidden");
            if (s.mode === "POMODORO") {
                const remaining = machine.getPomodoroPhaseRemainingSeconds();
                if (focusChronoDisplay) {
                    focusChronoDisplay.textContent = formatTimeMMSS(remaining);
                }
                if (focusCycleTag && s.pomodoroCycle && s.pomodoroConfig) {
                    focusCycleTag.textContent = `Cycle ${s.pomodoroCycle.currentCycle} / ${s.pomodoroConfig.cyclesBeforeLongBreak}`;
                    focusCycleTag.classList.remove("hidden");
                }
                if (s.state === "PHASE_AWAITING_BREAK") {
                    if (btnPauseToggle) {
                        btnPauseToggle.textContent = "Démarrer la pause";
                    }
                    if (statusText) {
                        statusText.textContent = "Cycle terminé";
                    }
                }
                else {
                    if (btnPauseToggle) {
                        btnPauseToggle.textContent = s.state === "POMO_WORK_PAUSED" ? "Reprendre" : "Pause";
                    }
                    if (statusText) {
                        statusText.textContent = s.state === "POMO_WORK_PAUSED" ? "En pause" : "En cours";
                    }
                }
                document.title = `${formatTimeMMSS(remaining)} (Cycle ${s.pomodoroCycle?.currentCycle ?? 1}) - ${skillName} | PAWSE`;
            }
            else {
                if (focusChronoDisplay) {
                    focusChronoDisplay.textContent = formatTimeHHMMSS(workSec);
                }
                if (focusCycleTag) {
                    focusCycleTag.classList.add("hidden");
                }
                if (btnPauseToggle) {
                    btnPauseToggle.textContent = s.state === "PAUSED_MANUAL" ? "Reprendre" : "Pause";
                }
                if (statusText) {
                    statusText.textContent = s.state === "PAUSED_MANUAL" ? "En pause" : "En cours";
                }
                document.title = `${formatTimeHHMMSS(workSec)} - ${skillName} | PAWSE`;
            }
            if (statusBadge) {
                if (s.state === "PAUSED_MANUAL" || s.state === "POMO_WORK_PAUSED" || s.state === "PHASE_AWAITING_BREAK") {
                    statusBadge.classList.add("is-paused");
                }
                else {
                    statusBadge.classList.remove("is-paused");
                }
            }
        }
        else if (s.state === "BREAK_RUNNING" ||
            s.state === "POMO_BREAK_SHORT" ||
            s.state === "POMO_BREAK_LONG" ||
            s.state === "PHASE_AWAITING_WORK") {
            screenFocus?.classList.add("hidden");
            screenBreak?.classList.remove("hidden");
            screenReview?.classList.add("hidden");
            if (s.mode === "POMODORO") {
                const remaining = machine.getPomodoroPhaseRemainingSeconds();
                if (breakChronoDisplay) {
                    breakChronoDisplay.textContent = formatTimeMMSS(remaining);
                }
                if (breakLabel) {
                    breakLabel.textContent = s.state === "POMO_BREAK_LONG" ? "PAUSE LONGUE" : "PAUSE COURTE";
                }
                if (breakMessage) {
                    breakMessage.textContent =
                        s.state === "PHASE_AWAITING_WORK"
                            ? "Pause terminée. Prêt à reprendre ?"
                            : "Prenez un moment pour respirer";
                }
                if (btnResumeWork) {
                    btnResumeWork.textContent =
                        s.state === "PHASE_AWAITING_WORK" ? "Lancer le cycle suivant" : "Reprendre le travail";
                }
                document.title = `Pause (${formatTimeMMSS(remaining)}) - ${skillName} | PAWSE`;
            }
            else {
                if (breakChronoDisplay) {
                    breakChronoDisplay.textContent = formatTimeMMSS(breakSec);
                }
                if (breakLabel) {
                    breakLabel.textContent = "PAUSE STRUCTURÉE";
                }
                if (breakMessage) {
                    breakMessage.textContent = "Prenez un moment pour respirer";
                }
                if (btnResumeWork) {
                    btnResumeWork.textContent = "Reprendre le travail";
                }
                document.title = `Pause (${formatTimeMMSS(breakSec)}) - ${skillName} | PAWSE`;
            }
        }
        else if (s.state === "SESSION_REVIEW") {
            screenFocus?.classList.add("hidden");
            screenBreak?.classList.add("hidden");
            screenReview?.classList.remove("hidden");
            const finalWorkSec = s.workAccumulatedSeconds;
            const isShort = finalWorkSec < 60;
            if (isShort) {
                reviewWarningShort?.classList.remove("hidden");
                formSaveFocus?.classList.add("hidden");
            }
            else {
                reviewWarningShort?.classList.add("hidden");
                formSaveFocus?.classList.remove("hidden");
                if (inputClientSessionId) {
                    inputClientSessionId.value = s.sessionId;
                }
                if (inputDurationSeconds) {
                    inputDurationSeconds.value = String(finalWorkSec);
                }
                if (inputSessionMode) {
                    inputSessionMode.value = s.mode;
                }
                if (inputPomodoroFormat) {
                    inputPomodoroFormat.value = s.pomodoroConfig?.preset ?? "";
                }
                if (inputCompletedCycles) {
                    inputCompletedCycles.value = String(s.pomodoroCycle?.completedCycles ?? 0);
                }
                if (inputTargetCycles) {
                    inputTargetCycles.value = String(s.pomodoroConfig?.cyclesBeforeLongBreak ?? 4);
                }
                if (inputBreakDurationSeconds) {
                    inputBreakDurationSeconds.value = String(s.breakAccumulatedSeconds);
                }
                if (reviewDurationText) {
                    reviewDurationText.textContent = formatDurationText(finalWorkSec);
                }
                if (reviewTotalText) {
                    const newTotalSec = initialCumulSeconds + finalWorkSec;
                    const totalHours = Math.floor(newTotalSec / 3600);
                    const totalMins = Math.floor((newTotalSec % 3600) / 60);
                    reviewTotalText.textContent = `${totalHours} h ${String(totalMins).padStart(2, "0")} min`;
                }
                if (s.mode === "POMODORO" && reviewStatCycles && reviewCyclesText) {
                    const count = s.pomodoroCycle?.completedCycles ?? 0;
                    reviewCyclesText.textContent = `${count} cycle${count > 1 ? "s" : ""} validé${count > 1 ? "s" : ""}`;
                    reviewStatCycles.classList.remove("hidden");
                }
                else if (reviewStatCycles) {
                    reviewStatCycles.classList.add("hidden");
                }
            }
            document.title = `Bilan - ${skillName} | PAWSE`;
        }
        announceState(s.state, workSec);
    }
    // Boucle de rafraîchissement d'interface et d'évaluation d'état (250 ms)
    const timerInterval = window.setInterval(() => {
        const isLeader = checkIsLeader();
        if (isLeader) {
            const beforeState = machine.getState();
            if (beforeState.mode === "POMODORO" &&
                (beforeState.state === "POMO_WORK_RUNNING" ||
                    beforeState.state === "POMO_BREAK_SHORT" ||
                    beforeState.state === "POMO_BREAK_LONG")) {
                machine.send({ type: "TICK", nowMs: Date.now() });
                const afterState = machine.getState();
                // Détection de transition vers une pause pour signal sonore
                if (beforeState.state === "POMO_WORK_RUNNING" &&
                    (afterState.state === "POMO_BREAK_SHORT" ||
                        afterState.state === "POMO_BREAK_LONG" ||
                        afterState.state === "PHASE_AWAITING_BREAK")) {
                    const soundId = `sound_${afterState.sessionId}_${afterState.pomodoroCycle?.completedCycles}_break`;
                    if (afterState.lastSoundPlayedId !== soundId && afterState.pomodoroConfig?.soundEnabled) {
                        const isLong = afterState.state === "POMO_BREAK_LONG" ||
                            afterState.pomodoroCycle?.currentPhase === "LONG_BREAK";
                        playChime(isLong);
                        afterState.lastSoundPlayedId = soundId;
                        machine.setState(afterState);
                    }
                }
            }
        }
        render();
        // Sauvegarde périodique toutes les 3 secondes (12 ticks de 250ms) pour préserver l'état
        tickCount += 1;
        if (tickCount % 12 === 0) {
            persist();
        }
    }, 250);
    // Synchronisation multi-onglets native (FR-013)
    window.addEventListener("storage", (e) => {
        if (e.key !== storageKey) {
            return;
        }
        if (e.newValue === null) {
            // La séance a été clôturée ou abandonnée dans un autre onglet
            isSessionClosed = true;
            window.clearInterval(timerInterval);
            return;
        }
        try {
            const synced = validateLocalFocusState(JSON.parse(e.newValue), skillId);
            if (synced) {
                isSessionClosed = false;
                machine.setState(synced);
                render();
            }
        }
        catch {
            // Ignorer
        }
    });
    // Gestion des événements clavier (FR-003, FR-010, FR-011)
    window.addEventListener("keydown", (e) => {
        const activeTag = document.activeElement?.tagName;
        if (e.code === "Space" && shouldHandleSpaceShortcut(activeTag)) {
            const s = machine.getState().state;
            if (s === "FOCUS_RUNNING" || s === "PAUSED_MANUAL" || s === "POMO_WORK_RUNNING" || s === "POMO_WORK_PAUSED") {
                e.preventDefault();
                machine.send({ type: "PAUSE_TOGGLE" });
                persist();
                render();
            }
            else if (s === "PHASE_AWAITING_BREAK") {
                e.preventDefault();
                machine.send({ type: "START_BREAK" });
                persist();
                render();
            }
            else if (s === "PHASE_AWAITING_WORK") {
                e.preventDefault();
                machine.send({ type: "START_NEXT_CYCLE" });
                persist();
                render();
            }
        }
        else if ((e.key === "d" || e.key === "D") && shouldHandleSpaceShortcut(activeTag)) {
            e.preventDefault();
            machine.send({ type: "TOGGLE_DEEP_FOCUS" });
            persist();
            render();
        }
        else if (e.key === "Escape") {
            if (machine.getState().isDeepFocus) {
                e.preventDefault();
                machine.send({ type: "EXIT_DEEP_FOCUS" });
                persist();
                render();
            }
        }
    });
    // Boutons Focus
    btnPauseToggle?.addEventListener("click", () => {
        const s = machine.getState().state;
        if (s === "PHASE_AWAITING_BREAK") {
            machine.send({ type: "START_BREAK" });
        }
        else {
            machine.send({ type: "PAUSE_TOGGLE" });
        }
        persist();
        render();
    });
    btnToggleDeep?.addEventListener("click", () => {
        machine.send({ type: "TOGGLE_DEEP_FOCUS" });
        persist();
        render();
    });
    btnTakeBreak?.addEventListener("click", () => {
        const s = machine.getState().state;
        if (s === "PHASE_AWAITING_BREAK") {
            machine.send({ type: "START_BREAK" });
        }
        else {
            machine.send({ type: "TAKE_BREAK" });
        }
        persist();
        render();
    });
    btnFinishFocus?.addEventListener("click", () => {
        machine.send({ type: "FINISH_SESSION" });
        persist();
        render();
    });
    // Boutons Break
    btnResumeWork?.addEventListener("click", () => {
        const s = machine.getState().state;
        if (s === "PHASE_AWAITING_WORK") {
            machine.send({ type: "START_NEXT_CYCLE" });
        }
        else {
            machine.send({ type: "RESUME_WORK" });
        }
        persist();
        render();
    });
    btnFinishDay?.addEventListener("click", () => {
        machine.send({ type: "FINISH_DAY" });
        persist();
        render();
    });
    // Bascule du panneau de configuration Pomodoro
    btnToggleMode?.addEventListener("click", () => {
        pomodoroConfigPanel?.classList.toggle("hidden");
    });
    function updatePresetSelection(preset) {
        selectedPreset = preset;
        const allPresets = [btnPresetClassic, btnPresetIntensive, btnPresetDeep, btnPresetCustom];
        allPresets.forEach((b) => b?.classList.remove("is-active"));
        if (preset === "CLASSIC")
            btnPresetClassic?.classList.add("is-active");
        if (preset === "INTENSIVE")
            btnPresetIntensive?.classList.add("is-active");
        if (preset === "DEEP")
            btnPresetDeep?.classList.add("is-active");
        if (preset === "CUSTOM")
            btnPresetCustom?.classList.add("is-active");
        if (preset === "CUSTOM") {
            customDurationsRow?.classList.remove("hidden");
        }
        else {
            customDurationsRow?.classList.add("hidden");
        }
    }
    btnPresetClassic?.addEventListener("click", () => updatePresetSelection("CLASSIC"));
    btnPresetIntensive?.addEventListener("click", () => updatePresetSelection("INTENSIVE"));
    btnPresetDeep?.addEventListener("click", () => updatePresetSelection("DEEP"));
    btnPresetCustom?.addEventListener("click", () => updatePresetSelection("CUSTOM"));
    btnStartPomodoroLaunch?.addEventListener("click", () => {
        let workSec = POMODORO_PRESETS.CLASSIC.work;
        let shortSec = POMODORO_PRESETS.CLASSIC.shortBreak;
        let longSec = POMODORO_PRESETS.CLASSIC.longBreak;
        if (selectedPreset === "CUSTOM") {
            const customWorkMins = Math.max(1, Number(inputCustomWork?.value) || 25);
            const customShortMins = Math.max(1, Number(inputCustomShort?.value) || 5);
            const customLongMins = Math.max(1, Number(inputCustomLong?.value) || 15);
            workSec = customWorkMins * 60;
            shortSec = customShortMins * 60;
            longSec = customLongMins * 60;
        }
        else {
            const p = POMODORO_PRESETS[selectedPreset];
            workSec = p.work;
            shortSec = p.shortBreak;
            longSec = p.longBreak;
        }
        const cycles = Math.max(1, Number(inputCyclesCount?.value) || 4);
        const auto = Boolean(checkboxAutoTransition?.checked);
        const sound = checkboxSound ? checkboxSound.checked : true;
        machine.send({
            type: "START_POMODORO",
            config: {
                preset: selectedPreset,
                workDurationSeconds: workSec,
                shortBreakDurationSeconds: shortSec,
                longBreakDurationSeconds: longSec,
                cyclesBeforeLongBreak: cycles,
                autoTransitions: auto,
                soundEnabled: sound,
            },
        });
        pomodoroConfigPanel?.classList.add("hidden");
        persist();
        render();
    });
    btnSwitchToClassic?.addEventListener("click", () => {
        machine.send({ type: "START_CLASSIC" });
        pomodoroConfigPanel?.classList.add("hidden");
        persist();
        render();
    });
    // Boutons Review
    btnReviewResume?.addEventListener("click", () => {
        machine.send({ type: "RESUME_WORK" });
        persist();
        render();
    });
    const handleAbandon = () => {
        window.clearInterval(timerInterval);
        purge();
        window.location.href = `/competences/${skillId}`;
    };
    btnReviewAbandon?.addEventListener("click", handleAbandon);
    btnAbandonFocus?.addEventListener("click", handleAbandon);
    formSaveFocus?.addEventListener("submit", () => {
        // Purge locale définitive avant la soumission pour éviter tout état résiduel
        window.clearInterval(timerInterval);
        purge();
    });
    // Rendu initial et persistance
    persist();
    render();
    // Nettoyage lors de la fermeture (sans réécrire un état purgé)
    window.addEventListener("beforeunload", () => {
        window.clearInterval(timerInterval);
        if (!isSessionClosed) {
            persist();
        }
    });
}
if (typeof window !== "undefined" && typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initFocusTimer);
    }
    else {
        initFocusTimer();
    }
}
