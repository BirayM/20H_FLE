/**
 * Module client interactif du minuteur Focus (Vanilla TypeScript, 0 framework, 0 CDN).
 * Respect strict des Principes I, III, V et VII de la Constitution.
 */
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
    if (state.state === "FOCUS_RUNNING" && state.currentSegmentStartTime !== null) {
        const elapsed = Math.max(0, Math.floor((nowMs - state.currentSegmentStartTime) / 1000));
        return state.workAccumulatedSeconds + elapsed;
    }
    return state.workAccumulatedSeconds;
}
/**
 * Calcule la durée de pause cumulée avec dérive temporelle strictement égale à zéro (SC-002).
 */
export function getElapsedBreakSeconds(state, nowMs = Date.now()) {
    if (state.state === "BREAK_RUNNING" && state.currentSegmentStartTime !== null) {
        const elapsed = Math.max(0, Math.floor((nowMs - state.currentSegmentStartTime) / 1000));
        return state.breakAccumulatedSeconds + elapsed;
    }
    return state.breakAccumulatedSeconds;
}
/**
 * Matrice de transitions déterministe de la machine à états finis.
 */
export function transitionFocusState(state, event, nowMs = Date.now()) {
    const currentNow = "nowMs" in event && typeof event.nowMs === "number" ? event.nowMs : nowMs;
    switch (event.type) {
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
            return state;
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
        case "FINISH_SESSION": {
            let workAcc = state.workAccumulatedSeconds;
            if (state.state === "FOCUS_RUNNING" && state.currentSegmentStartTime !== null) {
                workAcc += Math.max(0, Math.floor((currentNow - state.currentSegmentStartTime) / 1000));
            }
            return {
                ...state,
                state: "SESSION_REVIEW",
                workAccumulatedSeconds: workAcc,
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
    const validStates = ["FOCUS_RUNNING", "PAUSED_MANUAL", "BREAK_RUNNING", "SESSION_REVIEW"];
    if (typeof obj.state !== "string" || !validStates.includes(obj.state)) {
        return null;
    }
    const currentSegmentStartTime = typeof obj.currentSegmentStartTime === "number" && !isNaN(obj.currentSegmentStartTime)
        ? obj.currentSegmentStartTime
        : null;
    return {
        sessionId: obj.sessionId,
        skillId: obj.skillId,
        state: obj.state,
        workAccumulatedSeconds: Math.floor(obj.workAccumulatedSeconds),
        breakAccumulatedSeconds: Math.floor(obj.breakAccumulatedSeconds),
        currentSegmentStartTime,
        isDeepFocus: Boolean(obj.isDeepFocus),
        lastUpdatedAt: obj.lastUpdatedAt,
    };
}
/**
 * Fabrique de machine à états pour tests unitaires et exécution client.
 */
export function createFocusMachine(options) {
    const now = options.nowMs ?? Date.now();
    const sessionId = options.sessionId ?? (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "session-" + now);
    let state = {
        sessionId,
        skillId: options.skillId,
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
    };
}
// -------------------------------------------------------------
// Orchestration Client DOM dans le navigateur (uniquement en environnement window)
// -------------------------------------------------------------
function initFocusTimer() {
    const root = document.getElementById("focus-app");
    if (!root) {
        return;
    }
    const skillId = root.getAttribute("data-skill-id") || "";
    const skillName = root.getAttribute("data-skill-name") || "Compétence";
    const initialCumulSeconds = Number(root.getAttribute("data-current-total-seconds") || "0");
    const storageKey = `pawse_focus_${skillId}`;
    // Récupération ou initialisation résiliente de l'état (FR-012, FR-014)
    let initialState = null;
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
            initialState = validateLocalFocusState(JSON.parse(raw), skillId);
            if (!initialState) {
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
    const btnToggleDeep = document.getElementById("btn-toggle-deep");
    const focusChronoDisplay = document.getElementById("focus-chrono-display");
    const btnPauseToggle = document.getElementById("btn-pause-toggle");
    const btnTakeBreak = document.getElementById("btn-take-break");
    const btnFinishFocus = document.getElementById("btn-finish-focus");
    const breakChronoDisplay = document.getElementById("break-chrono-display");
    const btnResumeWork = document.getElementById("btn-resume-work");
    const btnFinishDay = document.getElementById("btn-finish-day");
    const reviewWarningShort = document.getElementById("review-warning-short");
    const formSaveFocus = document.getElementById("form-save-focus");
    const inputClientSessionId = document.getElementById("input-client-session-id");
    const inputDurationSeconds = document.getElementById("input-duration-seconds");
    const reviewDurationText = document.getElementById("review-duration-text");
    const reviewTotalText = document.getElementById("review-total-text");
    const btnReviewResume = document.getElementById("btn-review-resume");
    const btnReviewAbandon = document.getElementById("btn-review-abandon");
    const btnAbandonFocus = document.getElementById("btn-abandon-focus");
    let previousAnnouncedState = null;
    function persist() {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(machine.getState()));
        }
        catch {
            // Ignorer si localStorage désactivé en mode privé restreint
        }
    }
    function purge() {
        try {
            window.localStorage.removeItem(storageKey);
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
        if (state === "FOCUS_RUNNING") {
            announcer.textContent = "Reprise du travail de concentration.";
        }
        else if (state === "PAUSED_MANUAL") {
            const minutes = Math.floor(workSec / 60);
            announcer.textContent = `Séance en pause manuelle. Temps de travail : ${minutes} minutes.`;
        }
        else if (state === "BREAK_RUNNING") {
            announcer.textContent = "Pause structurée démarrée.";
        }
        else if (state === "SESSION_REVIEW") {
            announcer.textContent = `Séance terminée. Durée totale de travail : ${formatDurationText(workSec)}. Récapitulatif affiché.`;
        }
    }
    function render() {
        const s = machine.getState();
        const workSec = machine.getElapsedWorkSeconds();
        const breakSec = machine.getElapsedBreakSeconds();
        // Gestion du mode Deep Focus (FR-010, FR-011)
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
        // Gestion de la visibilité des écrans selon l'état de la machine
        if (s.state === "FOCUS_RUNNING" || s.state === "PAUSED_MANUAL") {
            screenFocus?.classList.remove("hidden");
            screenBreak?.classList.add("hidden");
            screenReview?.classList.add("hidden");
            if (focusChronoDisplay) {
                focusChronoDisplay.textContent = formatTimeHHMMSS(workSec);
            }
            if (btnPauseToggle) {
                btnPauseToggle.textContent = s.state === "PAUSED_MANUAL" ? "Reprendre" : "Pause";
            }
            if (statusText) {
                statusText.textContent = s.state === "PAUSED_MANUAL" ? "En pause" : "En cours";
            }
            if (statusBadge) {
                if (s.state === "PAUSED_MANUAL") {
                    statusBadge.classList.add("is-paused");
                }
                else {
                    statusBadge.classList.remove("is-paused");
                }
            }
            // Titre dynamique de l'onglet (FR-023)
            document.title = `${formatTimeHHMMSS(workSec)} - ${skillName} | PAWSE`;
        }
        else if (s.state === "BREAK_RUNNING") {
            screenFocus?.classList.add("hidden");
            screenBreak?.classList.remove("hidden");
            screenReview?.classList.add("hidden");
            if (breakChronoDisplay) {
                breakChronoDisplay.textContent = formatTimeMMSS(breakSec);
            }
            document.title = `Pause (${formatTimeMMSS(breakSec)}) - ${skillName} | PAWSE`;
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
                if (reviewDurationText) {
                    reviewDurationText.textContent = formatDurationText(finalWorkSec);
                }
                if (reviewTotalText) {
                    const newTotalSec = initialCumulSeconds + finalWorkSec;
                    const totalHours = Math.floor(newTotalSec / 3600);
                    const totalMins = Math.floor((newTotalSec % 3600) / 60);
                    reviewTotalText.textContent = `${totalHours} h ${String(totalMins).padStart(2, "0")} min`;
                }
            }
            document.title = `Bilan - ${skillName} | PAWSE`;
        }
        announceState(s.state, workSec);
    }
    // Boucle de rafraîchissement d'interface sans dérive
    const timerInterval = window.setInterval(() => {
        render();
        // Sauvegarde périodique toutes les 3 secondes pour préserver l'état en cas de fermeture brutale
        persist();
    }, 250);
    // Synchronisation multi-onglets native (FR-013)
    window.addEventListener("storage", (e) => {
        if (e.key === storageKey && e.newValue) {
            try {
                const synced = validateLocalFocusState(JSON.parse(e.newValue), skillId);
                if (synced) {
                    machine.setState(synced);
                    render();
                }
            }
            catch {
                // Ignorer
            }
        }
    });
    // Gestion des événements clavier (FR-003, FR-010, FR-011)
    window.addEventListener("keydown", (e) => {
        const activeTag = document.activeElement?.tagName;
        if (e.code === "Space" && shouldHandleSpaceShortcut(activeTag)) {
            const s = machine.getState().state;
            if (s === "FOCUS_RUNNING" || s === "PAUSED_MANUAL") {
                e.preventDefault();
                machine.send({ type: "PAUSE_TOGGLE" });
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
        machine.send({ type: "PAUSE_TOGGLE" });
        persist();
        render();
    });
    btnToggleDeep?.addEventListener("click", () => {
        machine.send({ type: "TOGGLE_DEEP_FOCUS" });
        persist();
        render();
    });
    btnTakeBreak?.addEventListener("click", () => {
        machine.send({ type: "TAKE_BREAK" });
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
        machine.send({ type: "RESUME_WORK" });
        persist();
        render();
    });
    btnFinishDay?.addEventListener("click", () => {
        machine.send({ type: "FINISH_DAY" });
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
        purge();
        window.location.href = `/competences/${skillId}`;
    };
    btnReviewAbandon?.addEventListener("click", handleAbandon);
    btnAbandonFocus?.addEventListener("click", handleAbandon);
    formSaveFocus?.addEventListener("submit", () => {
        // Purge locale immédiate avant la soumission pour éviter tout état résiduel
        purge();
    });
    // Rendu initial et persistance
    persist();
    render();
    // Nettoyage lors de la fermeture
    window.addEventListener("beforeunload", () => {
        window.clearInterval(timerInterval);
        persist();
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
