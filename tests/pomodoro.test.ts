import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { closeDatabase, initDatabase } from "../src/db/client.js";
import {
  createFocusMachine,
  getElapsedBreakSeconds,
  getElapsedWorkSeconds,
  getPomodoroPhaseRemainingSeconds,
  POMODORO_PRESETS,
  transitionFocusState,
  validateLocalFocusState,
  type LocalFocusState,
} from "../src/client/focus-timer.js";
import { findPracticeSessionByClientSessionId, sumPracticeSecondsBySkillId } from "../src/models/practice-session.js";

describe("Fonctionnalité Pomodoro - Tests unitaires et d'intégration", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  describe("1. Moteur temporel & Présélections Pomodoro", () => {
    it("démarre en mode Pomodoro Classique (25/5/15) avec 4 cycles par défaut", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        sessionId: "pomo-session-1",
        skillId: "skill-1",
        nowMs: startTime,
      });

      machine.send({ type: "START_POMODORO", nowMs: startTime });
      const state = machine.getState();

      expect(state.mode).toBe("POMODORO");
      expect(state.state).toBe("POMO_WORK_RUNNING");
      expect(state.pomodoroConfig?.preset).toBe("CLASSIC");
      expect(state.pomodoroConfig?.workDurationSeconds).toBe(25 * 60);
      expect(state.pomodoroConfig?.shortBreakDurationSeconds).toBe(5 * 60);
      expect(state.pomodoroConfig?.longBreakDurationSeconds).toBe(15 * 60);
      expect(state.pomodoroConfig?.cyclesBeforeLongBreak).toBe(4);
      expect(state.pomodoroConfig?.autoTransitions).toBe(false);

      expect(state.pomodoroCycle?.currentCycle).toBe(1);
      expect(state.pomodoroCycle?.completedCycles).toBe(0);
      expect(state.pomodoroCycle?.currentPhase).toBe("WORK");
      expect(state.pomodoroCycle?.phaseTargetSeconds).toBe(25 * 60);

      // Calcul du décompte restant
      const remaining = machine.getPomodoroPhaseRemainingSeconds(startTime + 60000); // après 1 min
      expect(remaining).toBe(24 * 60);
    });

    it("prend en charge les formats Intensif (50/10/20) et Approfondi (90/15/30)", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        skillId: "skill-1",
        nowMs: startTime,
      });

      // Format Intensif
      machine.send({
        type: "START_POMODORO",
        config: { preset: "INTENSIVE" },
        nowMs: startTime,
      });
      expect(machine.getState().pomodoroConfig?.workDurationSeconds).toBe(50 * 60);
      expect(machine.getState().pomodoroConfig?.shortBreakDurationSeconds).toBe(10 * 60);
      expect(machine.getState().pomodoroConfig?.longBreakDurationSeconds).toBe(20 * 60);

      // Format Approfondi
      machine.send({
        type: "START_POMODORO",
        config: { preset: "DEEP" },
        nowMs: startTime,
      });
      expect(machine.getState().pomodoroConfig?.workDurationSeconds).toBe(90 * 60);
      expect(machine.getState().pomodoroConfig?.shortBreakDurationSeconds).toBe(15 * 60);
      expect(machine.getState().pomodoroConfig?.longBreakDurationSeconds).toBe(30 * 60);
    });

    it("prend en charge les durées personnalisées arbitraires", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        skillId: "skill-1",
        nowMs: startTime,
      });

      machine.send({
        type: "START_POMODORO",
        config: {
          preset: "CUSTOM",
          workDurationSeconds: 15 * 60,
          shortBreakDurationSeconds: 3 * 60,
          longBreakDurationSeconds: 10 * 60,
          cyclesBeforeLongBreak: 3,
        },
        nowMs: startTime,
      });

      const state = machine.getState();
      expect(state.pomodoroConfig?.preset).toBe("CUSTOM");
      expect(state.pomodoroConfig?.workDurationSeconds).toBe(15 * 60);
      expect(state.pomodoroConfig?.shortBreakDurationSeconds).toBe(3 * 60);
      expect(state.pomodoroConfig?.longBreakDurationSeconds).toBe(10 * 60);
      expect(state.pomodoroConfig?.cyclesBeforeLongBreak).toBe(3);
    });
  });

  describe("2. Transitions manuelles et automatiques", () => {
    it("transition manuelle : attend la validation explicite pour lancer la pause", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        skillId: "skill-1",
        nowMs: startTime,
      });

      machine.send({
        type: "START_POMODORO",
        config: { preset: "CLASSIC", autoTransitions: false },
        nowMs: startTime,
      });

      // Avancement à 25 minutes exactement (fin du cycle 1)
      const endWorkTime = startTime + 25 * 60 * 1000;
      machine.send({ type: "TICK", nowMs: endWorkTime });

      const stateAfterTick = machine.getState();
      expect(stateAfterTick.state).toBe("PHASE_AWAITING_BREAK");
      expect(stateAfterTick.workAccumulatedSeconds).toBe(25 * 60);
      expect(stateAfterTick.pomodoroCycle?.completedCycles).toBe(1);
      expect(stateAfterTick.pomodoroCycle?.currentPhase).toBe("SHORT_BREAK");

      // Clic explicite pour démarrer la pause
      const startBreakTime = endWorkTime + 10000; // 10s plus tard
      machine.send({ type: "START_BREAK", nowMs: startBreakTime });

      expect(machine.getState().state).toBe("POMO_BREAK_SHORT");
      expect(machine.getState().pomodoroCycle?.phaseTargetSeconds).toBe(5 * 60);
    });

    it("transition automatique : enchaîne directement le travail et la pause courte puis longue", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        skillId: "skill-1",
        nowMs: startTime,
      });

      machine.send({
        type: "START_POMODORO",
        config: { preset: "CLASSIC", cyclesBeforeLongBreak: 2, autoTransitions: true },
        nowMs: startTime,
      });

      // 1. Fin du cycle 1 (25 min de travail)
      const t1 = startTime + 25 * 60 * 1000;
      machine.send({ type: "TICK", nowMs: t1 });
      expect(machine.getState().state).toBe("POMO_BREAK_SHORT"); // Cycle 1 < 2 => pause courte
      expect(machine.getState().pomodoroCycle?.completedCycles).toBe(1);

      // 2. Fin de la pause courte (5 min)
      const t2 = t1 + 5 * 60 * 1000;
      machine.send({ type: "TICK", nowMs: t2 });
      expect(machine.getState().state).toBe("POMO_WORK_RUNNING"); // Cycle 2
      expect(machine.getState().pomodoroCycle?.currentCycle).toBe(2);

      // 3. Fin du cycle 2 (25 min de travail) -> Atteinte de cyclesBeforeLongBreak (2)
      const t3 = t2 + 25 * 60 * 1000;
      machine.send({ type: "TICK", nowMs: t3 });
      expect(machine.getState().state).toBe("POMO_BREAK_LONG"); // Pause longue déclenchée
      expect(machine.getState().pomodoroCycle?.completedCycles).toBe(2);
      expect(machine.getState().pomodoroCycle?.phaseTargetSeconds).toBe(15 * 60);
    });
  });

  describe("3. Intégrité des données lors des interruptions", () => {
    it("préserve le temps de travail accompli sans valider le cycle incomplet", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        skillId: "skill-1",
        nowMs: startTime,
      });

      machine.send({
        type: "START_POMODORO",
        config: { preset: "CLASSIC" },
        nowMs: startTime,
      });

      // Travail pendant 14 minutes 30 secondes (870 secondes) puis interruption
      const interruptTime = startTime + 870 * 1000;
      machine.send({ type: "INTERRUPT_SESSION", nowMs: interruptTime });

      const finalState = machine.getState();
      expect(finalState.state).toBe("SESSION_REVIEW");
      expect(finalState.workAccumulatedSeconds).toBe(870);
      expect(finalState.pomodoroCycle?.completedCycles).toBe(0); // Le cycle partiel n'est pas validé
    });

    it("exclut strictement le temps de pause des secondes de travail", () => {
      const startTime = 1000000;
      const machine = createFocusMachine({
        skillId: "skill-1",
        nowMs: startTime,
      });

      machine.send({
        type: "START_POMODORO",
        config: { preset: "CLASSIC", autoTransitions: true },
        nowMs: startTime,
      });

      // Cycle 1 complet (25 min = 1500 s)
      const t1 = startTime + 1500 * 1000;
      machine.send({ type: "TICK", nowMs: t1 });

      // Pause courte complète (5 min = 300 s)
      const t2 = t1 + 300 * 1000;
      machine.send({ type: "TICK", nowMs: t2 });

      // Cycle 2 travaillé pendant 10 minutes (600 s)
      const t3 = t2 + 600 * 1000;
      machine.send({ type: "INTERRUPT_SESSION", nowMs: t3 });

      const state = machine.getState();
      expect(state.workAccumulatedSeconds).toBe(1500 + 600); // 2100 s (35 min)
      expect(state.breakAccumulatedSeconds).toBe(300); // 300 s de pause isolées
      expect(state.pomodoroCycle?.completedCycles).toBe(1);
    });
  });

  describe("4. Persistance & Restauration d'état (validateLocalFocusState)", () => {
    it("valide et restaure un état Pomodoro sérialisé en JSON", () => {
      const serialized = {
        sessionId: "pomo-uuid-test",
        skillId: "skill-test-1",
        mode: "POMODORO",
        state: "POMO_WORK_RUNNING",
        workAccumulatedSeconds: 1500,
        breakAccumulatedSeconds: 300,
        currentSegmentStartTime: 1700000000000,
        isDeepFocus: true,
        lastUpdatedAt: 1700000000000,
        pomodoroConfig: {
          preset: "INTENSIVE",
          workDurationSeconds: 3000,
          shortBreakDurationSeconds: 600,
          longBreakDurationSeconds: 1200,
          cyclesBeforeLongBreak: 4,
          autoTransitions: true,
          soundEnabled: false,
        },
        pomodoroCycle: {
          currentCycle: 2,
          completedCycles: 1,
          currentPhase: "WORK",
          phaseTargetSeconds: 3000,
          phaseElapsedSeconds: 0,
          phaseSegmentStartTime: 1700000000000,
        },
      };

      const restored = validateLocalFocusState(serialized, "skill-test-1");
      expect(restored).not.toBeNull();
      expect(restored?.mode).toBe("POMODORO");
      expect(restored?.state).toBe("POMO_WORK_RUNNING");
      expect(restored?.pomodoroConfig?.preset).toBe("INTENSIVE");
      expect(restored?.pomodoroConfig?.soundEnabled).toBe(false);
      expect(restored?.pomodoroCycle?.completedCycles).toBe(1);
    });
  });

  describe("5. Intégration HTTP POST /competences/:id/focus/enregistrer", () => {
    async function setupAuthenticatedUserAndSkill(email: string = "pomodoro-user@example.com") {
      const regRes = await request(app).get("/inscription");
      const cookie = regRes.headers["set-cookie"]?.[0] || "";
      const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const authRes = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email,
          password: "SuperSecretPassword123",
          _csrf: regCsrf,
        });

      const authCookie = authRes.headers["set-cookie"]?.[0] || cookie;

      const compRes = await request(app)
        .get("/competences")
        .set("Cookie", [authCookie]);

      const csrf = compRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const createRes = await request(app)
        .post("/competences")
        .set("Cookie", [authCookie])
        .type("form")
        .send({
          name: "Français Pomodoro",
          description: "Pratique par cycles",
          _csrf: csrf,
        });

      const skillId = createRes.headers.location!.split("/").pop()!;
      return { authCookie, csrf, skillId };
    }

    it("persiste une séance Pomodoro avec ses métriques et n'ajoute que les secondes de travail aux 20h", async () => {
      const { authCookie, csrf, skillId } = await setupAuthenticatedUserAndSkill();
      const clientSessionId = "550e8400-e29b-41d4-a716-446655440000";

      const res = await request(app)
        .post(`/competences/${skillId}/focus/enregistrer`)
        .set("Cookie", [authCookie])
        .type("form")
        .send({
          client_session_id: clientSessionId,
          duration_seconds: "3000", // 50 minutes de travail net
          session_mode: "POMODORO",
          pomodoro_format: "CLASSIC",
          completed_cycles: "2",
          target_cycles: "4",
          break_duration_seconds: "600", // 10 minutes de pause
          notes: "Deux cycles Pomodoro complétés sans distraction.",
          _csrf: csrf,
        });

      expect(res.status).toBe(303);
      expect(res.headers.location).toBe(`/competences/${skillId}`);

      // Vérification en base SQLite
      const session = findPracticeSessionByClientSessionId(clientSessionId);
      expect(session).not.toBeNull();
      expect(session?.durationSeconds).toBe(3000);
      expect(session?.durationMinutes).toBe(50);
      expect(session?.sessionMode).toBe("POMODORO");
      expect(session?.pomodoroFormat).toBe("CLASSIC");
      expect(session?.completedCycles).toBe(2);
      expect(session?.targetCycles).toBe(4);
      expect(session?.breakDurationSeconds).toBe(600);

      // Vérification que les 20h ne comptabilisent QUE duration_seconds (3000s) et pas breakDurationSeconds (600s)
      const totalSeconds = sumPracticeSecondsBySkillId(skillId);
      expect(totalSeconds).toBe(3000); // 3000s = 50 min, PAS 3600s !
    });

    it("assure l'idempotence stricte sur double enregistrement d'une séance Pomodoro", async () => {
      const { authCookie, csrf, skillId } = await setupAuthenticatedUserAndSkill();
      const clientSessionId = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

      const payload = {
        client_session_id: clientSessionId,
        duration_seconds: "1500",
        session_mode: "POMODORO",
        pomodoro_format: "CLASSIC",
        completed_cycles: "1",
        _csrf: csrf,
      };

      // 1ère soumission
      const res1 = await request(app)
        .post(`/competences/${skillId}/focus/enregistrer`)
        .set("Cookie", [authCookie])
        .type("form")
        .send(payload);
      expect(res1.status).toBe(303);

      // 2ème soumission identique (idempotente)
      const res2 = await request(app)
        .post(`/competences/${skillId}/focus/enregistrer`)
        .set("Cookie", [authCookie])
        .type("form")
        .send(payload);
      expect(res2.status).toBe(303);

      // Vérifier que le total reste strictement à 1500s (aucun doublon)
      const totalSeconds = sumPracticeSecondsBySkillId(skillId);
      expect(totalSeconds).toBe(1500);
    });
  });
});
