import { describe, expect, it } from "vitest";
import {
  TARGET_MINUTES,
  formatDuration,
  formatRemaining,
  formatBadgeTitle,
  calculateProgress,
} from "../src/services/skills.js";

describe("Calculs de progression, formatage et constantes (Phase 2 - T003)", () => {
  it("définit TARGET_MINUTES à 1200 (20 heures)", () => {
    expect(TARGET_MINUTES).toBe(1200);
  });

  it("formate correctement les durées avec formatDuration", () => {
    expect(formatDuration(0)).toBe("0 h 00 min");
    expect(formatDuration(45)).toBe("0 h 45 min");
    expect(formatDuration(60)).toBe("1 h 00 min");
    expect(formatDuration(90)).toBe("1 h 30 min");
    expect(formatDuration(450)).toBe("7 h 30 min");
    expect(formatDuration(1200)).toBe("20 h 00 min");
    expect(formatDuration(1350)).toBe("22 h 30 min");
  });

  it("formate correctement le temps restant avec formatRemaining", () => {
    expect(formatRemaining(1200)).toBe("20 h 00 min");
    expect(formatRemaining(750)).toBe("12 h 30 min");
    expect(formatRemaining(45)).toBe("0 h 45 min");
    expect(formatRemaining(0)).toBe("0 h restante");
    expect(formatRemaining(-15)).toBe("0 h restante");
  });

  it("génère dynamiquement l'intitulé de badge avec formatBadgeTitle", () => {
    expect(formatBadgeTitle("Expression orale B1")).toBe("Débutant en Expression orale B1");
    expect(formatBadgeTitle("Compréhension")).toBe("Débutant en Compréhension");
  });

  it("calcule la progression à 0 minute", () => {
    const progress = calculateProgress(0);
    expect(progress.totalMinutes).toBe(0);
    expect(progress.remainingMinutes).toBe(1200);
    expect(progress.percentage).toBe(0.0);
    expect(progress.clampedPercentage).toBe(0);
    expect(progress.formattedTotal).toBe("0 h 00 min");
    expect(progress.formattedRemaining).toBe("20 h 00 min");
  });

  it("calcule la progression pour une valeur intermédiaire (ex: 450 min / 7h30)", () => {
    const progress = calculateProgress(450);
    expect(progress.totalMinutes).toBe(450);
    expect(progress.remainingMinutes).toBe(750);
    expect(progress.percentage).toBe(37.5);
    expect(progress.clampedPercentage).toBe(37.5);
    expect(progress.formattedTotal).toBe("7 h 30 min");
    expect(progress.formattedRemaining).toBe("12 h 30 min");
  });

  it("calcule la progression pour 20h exactes (1200 minutes)", () => {
    const progress = calculateProgress(1200);
    expect(progress.totalMinutes).toBe(1200);
    expect(progress.remainingMinutes).toBe(0);
    expect(progress.percentage).toBe(100.0);
    expect(progress.clampedPercentage).toBe(100);
    expect(progress.formattedTotal).toBe("20 h 00 min");
    expect(progress.formattedRemaining).toBe("0 h restante");
  });

  it("calcule la progression en cas de dépassement (ex: 1500 minutes / 25h)", () => {
    const progress = calculateProgress(1500);
    expect(progress.totalMinutes).toBe(1500);
    expect(progress.remainingMinutes).toBe(0);
    expect(progress.percentage).toBe(125.0);
    expect(progress.clampedPercentage).toBe(100);
    expect(progress.formattedTotal).toBe("25 h 00 min");
    expect(progress.formattedRemaining).toBe("0 h restante");
  });
});

import request from "supertest";
import { afterEach, beforeEach } from "vitest";
import { app } from "../src/app.js";
import { closeDatabase, getDatabase, initDatabase } from "../src/db/client.js";
import {
  createSkill,
  findSkillByIdAndUserId,
  listSkillsByUserId,
} from "../src/models/skill.js";
import { createUser } from "../src/models/user.js";

describe("Modèle Compétences (Phase 3 - T008)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  it("crée une compétence avec un UUID v4 et persiste les attributs", () => {
    const user = createUser({ email: "apprenant@example.com", passwordHash: "hash123" });
    const skill = createSkill(user.id, {
      name: "Expression orale B2",
      description: "Pratique des débats d'actualité",
    });

    expect(skill.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(skill.userId).toBe(user.id);
    expect(skill.name).toBe("Expression orale B2");
    expect(skill.description).toBe("Pratique des débats d'actualité");
    expect(skill.createdAt).toBeDefined();
    expect(skill.updatedAt).toBeDefined();

    const found = findSkillByIdAndUserId(skill.id, user.id);
    expect(found).not.toBeNull();
    expect(found?.name).toBe("Expression orale B2");
  });

  it("gère une description facultative (null si vide ou omise)", () => {
    const user = createUser({ email: "apprenant2@example.com", passwordHash: "hash123" });
    const skill = createSkill(user.id, {
      name: "Compréhension écrite",
      description: "   ",
    });

    expect(skill.description).toBeNull();
  });

  it("liste les compétences de l'utilisateur par ordre chronologique inverse (createdAt DESC)", async () => {
    const user = createUser({ email: "apprenant3@example.com", passwordHash: "hash123" });
    const skill1 = createSkill(user.id, { name: "Compétence 1" });
    // Petit délai pour assurer un createdAt distinct si besoin
    const skill2 = createSkill(user.id, { name: "Compétence 2" });

    const list = listSkillsByUserId(user.id);
    expect(list.length).toBe(2);
    expect(list[0]?.id).toBe(skill2.id);
    expect(list[1]?.id).toBe(skill1.id);
  });

  it("isole strictement les compétences par userId", () => {
    const userA = createUser({ email: "a@example.com", passwordHash: "hash1" });
    const userB = createUser({ email: "b@example.com", passwordHash: "hash2" });

    const skillA = createSkill(userA.id, { name: "Skill A" });

    expect(findSkillByIdAndUserId(skillA.id, userB.id)).toBeNull();
    expect(listSkillsByUserId(userB.id)).toEqual([]);
  });
});

describe("Routes HTTP User Story 1 (Phase 3 - T009)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function registerAndLogin(email: string = "apprenant-http@example.com") {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email,
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    const compRes = await request(app)
      .get("/competences")
      .set("Cookie", [authCookie]);

    const csrf = compRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    return { authCookie, csrf };
  }

  it("redirige un visiteur anonyme en 303 vers /connexion pour toutes les routes de compétences", async () => {
    const r1 = await request(app).get("/competences");
    expect(r1.status).toBe(303);
    expect(r1.headers.location).toMatch(/^\/connexion\?returnTo=(%2Fcompetences|\/competences)$/);

    const r2 = await request(app).get("/competences/nouvelle");
    expect(r2.status).toBe(303);

    const r3 = await request(app).post("/competences").type("form").send({ name: "Test" });
    expect(r3.status).toBe(303);

    const r4 = await request(app).get("/competences/12345");
    expect(r4.status).toBe(303);
  });

  it("affiche l'état vide sur GET /competences quand aucune compétence n'existe", async () => {
    const { authCookie } = await registerAndLogin();
    const res = await request(app).get("/competences").set("Cookie", [authCookie]);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html;\s*charset=utf-8/i);
    expect(res.headers["cache-control"]).toMatch(/no-store/i);
    expect(res.text).toContain("/competences/nouvelle");
    expect(res.text).toContain("Aucune compétence");
  });

  it("affiche le formulaire GET /competences/nouvelle avec champ _csrf", async () => {
    const { authCookie } = await registerAndLogin();
    const res = await request(app).get("/competences/nouvelle").set("Cookie", [authCookie]);

    expect(res.status).toBe(200);
    expect(res.text).toContain('<form method="POST" action="/competences"');
    expect(res.text).toContain('name="_csrf"');
    expect(res.text).toContain('name="name"');
    expect(res.text).toContain('name="description"');
  });

  it("rejette POST /competences avec HTTP 403 si jeton _csrf absent ou invalide", async () => {
    const { authCookie } = await registerAndLogin();

    const resNoCsrf = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({ name: "Expression orale" });

    expect(resNoCsrf.status).toBe(403);

    const resBadCsrf = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({ name: "Expression orale", _csrf: "invalide" });

    expect(resBadCsrf.status).toBe(403);
  });

  it("rejette POST /competences avec HTTP 422 et message si nom vide ou trop long", async () => {
    const { authCookie, csrf } = await registerAndLogin();

    const resEmpty = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({ name: "   ", _csrf: csrf });

    expect(resEmpty.status).toBe(422);
    expect(resEmpty.text).toContain("Le nom de la compétence est requis.");
    expect(resEmpty.text).toContain('aria-describedby="name-error"');

    const resTooLong = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({ name: "A".repeat(121), _csrf: csrf });

    expect(resTooLong.status).toBe(422);
    expect(resTooLong.text).toContain("Le nom de la compétence ne peut pas dépasser 120 caractères.");

    const resDescTooLong = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({ name: "Valide", description: "B".repeat(1001), _csrf: csrf });

    expect(resDescTooLong.status).toBe(422);
    expect(resDescTooLong.text).toContain("La description ne peut pas dépasser 1000 caractères.");
  });

  it("crée une compétence valide et redirige en 303 vers /competences/:id", async () => {
    const { authCookie, csrf } = await registerAndLogin();

    const res = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "Expression orale B1",
        description: "Préparation au DELF B1",
        _csrf: csrf,
      });

    expect(res.status).toBe(303);
    const location = res.headers.location;
    expect(location).toBeDefined();
    expect(location).toMatch(/^\/competences\/[0-9a-f-]{36}$/);

    const detailRes = await request(app)
      .get(location!)
      .set("Cookie", [authCookie]);

    expect(detailRes.status).toBe(200);
    expect(detailRes.headers["cache-control"]).toMatch(/no-store/i);
    expect(detailRes.text).toContain("Expression orale B1");
    expect(detailRes.text).toContain("Préparation au DELF B1");
    expect(detailRes.text).toContain("0 h 00 min");
    expect(detailRes.text).toContain("20 h 00 min");

    const listRes = await request(app)
      .get("/competences")
      .set("Cookie", [authCookie]);

    expect(listRes.status).toBe(200);
    expect(listRes.text).toContain("Expression orale B1");
    expect(listRes.text).toContain(`href="${location}/focus"`);
    expect(listRes.text).toContain(`href="${location}/supprimer"`);
    expect(listRes.text).toContain('aria-label="Supprimer Expression orale B1"');
  });
});

import {
  createPracticeSession,
  findPracticeSessionById,
  listPracticeSessionsBySkillId,
  updatePracticeSession,
  deletePracticeSession,
  sumPracticeMinutesBySkillId,
} from "../src/models/practice-session.js";

describe("Modèle Séances de Pratique (Phase 4 - T016)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  it("crée une séance avec UUID v4 et persiste les attributs", () => {
    const user = createUser({ email: "session-model@example.com", passwordHash: "h1" });
    const skill = createSkill(user.id, { name: "Grammaire" });

    const session = createPracticeSession(skill.id, {
      durationMinutes: 90,
      sessionDate: "2026-11-30",
      notes: "Révision du subjonctif",
    });

    expect(session.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(session.skillId).toBe(skill.id);
    expect(session.durationMinutes).toBe(90);
    expect(session.sessionDate).toBe("2026-11-30");
    expect(session.notes).toBe("Révision du subjonctif");
    expect(session.createdAt).toBeDefined();

    const found = findPracticeSessionById(session.id);
    expect(found).not.toBeNull();
    expect(found?.durationMinutes).toBe(90);
  });

  it("calcule la somme totale des minutes en base et trie chronologiquement (sessionDate DESC, createdAt DESC)", () => {
    const user = createUser({ email: "session-sum@example.com", passwordHash: "h1" });
    const skill = createSkill(user.id, { name: "Lecture" });

    createPracticeSession(skill.id, {
      durationMinutes: 45,
      sessionDate: "2026-11-01",
    });
    createPracticeSession(skill.id, {
      durationMinutes: 60,
      sessionDate: "2026-11-15",
    });
    createPracticeSession(skill.id, {
      durationMinutes: 30,
      sessionDate: "2026-11-15",
    });

    const sum = sumPracticeMinutesBySkillId(skill.id);
    expect(sum).toBe(135);

    const list = listPracticeSessionsBySkillId(skill.id);
    expect(list.length).toBe(3);
    expect(list[0]?.sessionDate).toBe("2026-11-15");
    expect(list[2]?.sessionDate).toBe("2026-11-01");
  });

  it("met à jour et supprime une séance de pratique", () => {
    const user = createUser({ email: "session-crud@example.com", passwordHash: "h1" });
    const skill = createSkill(user.id, { name: "Écoute" });

    const session = createPracticeSession(skill.id, {
      durationMinutes: 60,
      sessionDate: "2026-11-20",
    });

    const updated = updatePracticeSession(session.id, {
      durationMinutes: 75,
      sessionDate: "2026-11-21",
      notes: "Ajout podcast",
    });

    expect(updated?.durationMinutes).toBe(75);
    expect(updated?.sessionDate).toBe("2026-11-21");
    expect(updated?.notes).toBe("Ajout podcast");

    const deleted = deletePracticeSession(session.id);
    expect(deleted).toBe(true);
    expect(findPracticeSessionById(session.id)).toBeNull();
    expect(sumPracticeMinutesBySkillId(skill.id)).toBe(0);
  });
});

describe("Routes HTTP User Story 2 - Gestion des séances (Phase 4 - T017)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function registerAndLoginWithSkill(email: string = "user-sessions-http@example.com") {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email,
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    const newRes = await request(app)
      .get("/competences/nouvelle")
      .set("Cookie", [authCookie]);

    const csrf = newRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const createRes = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "Phonétique FLE",
        _csrf: csrf,
      });

    const skillUrl = createRes.headers.location!;
    const skillId = skillUrl.split("/").pop()!;

    return { authCookie, csrf, skillId };
  }

  it("enregistre une séance valide (heures + minutes) et redirige en 303 vers /competences/:id", async () => {
    const { authCookie, csrf, skillId } = await registerAndLoginWithSkill();

    const res = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "1",
        minutes: "30",
        session_date: "2026-11-25",
        notes: "Exercices de voyelles nasales",
        _csrf: csrf,
      });

    expect(res.status).toBe(303);
    expect(res.headers.location).toBe(`/competences/${skillId}`);

    const detailRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(detailRes.status).toBe(200);
    expect(detailRes.text).toContain("1 h 30 min");
    expect(detailRes.text).toContain("Exercices de voyelles nasales");
  });

  it("valide strictement les bornes de durée et les messages d'erreur HTTP 422", async () => {
    const { authCookie, csrf, skillId } = await registerAndLoginWithSkill();

    // Durée 0h00
    const zeroRes = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "0",
        minutes: "0",
        session_date: "2026-11-25",
        _csrf: csrf,
      });

    expect(zeroRes.status).toBe(422);
    expect(zeroRes.text).toContain("La durée de la séance doit être strictement supérieure à zéro.");

    // Heures invalides (hors 0-24)
    const badHoursRes = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "-1",
        minutes: "15",
        session_date: "2026-11-25",
        _csrf: csrf,
      });

    expect(badHoursRes.status).toBe(422);
    expect(badHoursRes.text).toMatch(/Le nombre d(&#039;|')heures est invalide\./);

    // Minutes invalides (hors 0-59)
    const badMinRes = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "1",
        minutes: "60",
        session_date: "2026-11-25",
        _csrf: csrf,
      });

    expect(badMinRes.status).toBe(422);
    expect(badMinRes.text).toContain("Le nombre de minutes doit être compris entre 0 et 59.");

    // Durée > 24h (ex: 24h01 = 1441 min)
    const tooLongRes = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "24",
        minutes: "1",
        session_date: "2026-11-25",
        _csrf: csrf,
      });

    expect(tooLongRes.status).toBe(422);
    expect(tooLongRes.text).toMatch(/La durée d(&#039;|')une séance ne peut pas dépasser 24 heures\./);
  });

  it("valide les dates calendaires (rejet date future et trop ancienne)", async () => {
    const { authCookie, csrf, skillId } = await registerAndLoginWithSkill();

    // Date future (ex: année 2099)
    const futureRes = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "1",
        minutes: "0",
        session_date: "2099-12-31",
        _csrf: csrf,
      });

    expect(futureRes.status).toBe(422);
    expect(futureRes.text).toContain("La date de la séance ne peut pas être située dans le futur.");

    // Date trop ancienne (< 2020-01-01)
    const oldRes = await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "1",
        minutes: "0",
        session_date: "2019-12-31",
        _csrf: csrf,
      });

    expect(oldRes.status).toBe(422);
    expect(oldRes.text).toContain("La date de la séance est trop ancienne.");
  });

  it("permet de modifier une séance de pratique", async () => {
    const { authCookie, csrf, skillId } = await registerAndLoginWithSkill();

    await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "1",
        minutes: "0",
        session_date: "2026-11-20",
        notes: "Initiale",
        _csrf: csrf,
      });

    const detailRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    const editMatch = detailRes.text.match(
      new RegExp(`/competences/${skillId}/seances/([0-9a-f-]+)/modifier`)
    );
    expect(editMatch).not.toBeNull();
    const sessionId = editMatch![1];

    const editPageRes = await request(app)
      .get(`/competences/${skillId}/seances/${sessionId}/modifier`)
      .set("Cookie", [authCookie]);

    expect(editPageRes.status).toBe(200);
    expect(editPageRes.text).toContain('name="hours"');
    expect(editPageRes.text).toContain("value=\"1\"");
    expect(editPageRes.text).toContain("Initiale");

    const updateRes = await request(app)
      .post(`/competences/${skillId}/seances/${sessionId}/modifier`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "2",
        minutes: "15",
        session_date: "2026-11-21",
        notes: "Modifiée",
        _csrf: csrf,
      });

    expect(updateRes.status).toBe(303);
    expect(updateRes.headers.location).toBe(`/competences/${skillId}`);

    const afterRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(afterRes.text).toContain("2 h 15 min");
    expect(afterRes.text).toContain("Modifiée");
  });

  it("permet de supprimer définitivement une séance de pratique", async () => {
    const { authCookie, csrf, skillId } = await registerAndLoginWithSkill();

    await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "0",
        minutes: "45",
        session_date: "2026-11-20",
        _csrf: csrf,
      });

    const detailRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    const editMatch = detailRes.text.match(
      new RegExp(`/competences/${skillId}/seances/([0-9a-f-]+)/modifier`)
    );
    const sessionId = editMatch![1];

    const delRes = await request(app)
      .post(`/competences/${skillId}/seances/${sessionId}/supprimer`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({ _csrf: csrf });

    expect(delRes.status).toBe(303);
    expect(delRes.headers.location).toBe(`/competences/${skillId}`);

    const afterDelRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(afterDelRes.text).toContain("0 h 00 min");
    expect(afterDelRes.text).not.toContain("0 h 45 min");
  });

  it("affiche le bouton d'accès au minuteur Focus a.btn-focus-launch pointant vers /competences/:id/focus (005-focus-timer-sessions - T009)", async () => {
    const { authCookie, skillId } = await registerAndLoginWithSkill();

    const res = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(res.status).toBe(200);
    expect(res.text).toMatch(
      new RegExp(`<a[^>]*href=["']/competences/${skillId}/focus["'][^>]*class=["'][^"']*btn-focus-launch[^"']*["']`, "i")
    );
    expect(res.text).toContain("Démarrer une session Focus");
  });
});

describe("Visualisation du cumul et de la jauge vers 20h (Phase 5 - T023)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function setupUserWithProgress(minutes: number) {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email: "progress-test@example.com",
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    const newRes = await request(app)
      .get("/competences/nouvelle")
      .set("Cookie", [authCookie]);

    const csrf = newRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const createRes = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "Vocabulaire courant",
        _csrf: csrf,
      });

    const skillUrl = createRes.headers.location!;
    const skillId = skillUrl.split("/").pop()!;

    if (minutes > 0) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      await request(app)
        .post(`/competences/${skillId}/seances`)
        .set("Cookie", [authCookie])
        .type("form")
        .send({
          hours: String(hours),
          minutes: String(mins),
          session_date: "2026-11-20",
          notes: "Session de révision",
          _csrf: csrf,
        });
    }

    return { authCookie, skillId };
  }

  it("affiche les métriques exactes, la typographie chiffres et la jauge accessible pour 7h30 (450 min)", async () => {
    const { authCookie, skillId } = await setupUserWithProgress(450);

    const res = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(res.status).toBe(200);

    // Métriques textuelles
    expect(res.text).toContain("7 h 30 min");
    expect(res.text).toContain("12 h 30 min");
    expect(res.text).toContain("37,5&nbsp;%");

    // Typographie JetBrains Mono pour les chiffres
    expect(res.text).toContain("var(--police-chiffres)");

    // Jauge graphique horizontale accessible
    expect(res.text).toContain('role="progressbar"');
    expect(res.text).toContain('aria-valuenow="7.5"');
    expect(res.text).toContain('aria-valuemin="0"');
    expect(res.text).toContain('aria-valuemax="20"');
    expect(res.text).toContain('aria-label="Progression vers 20 heures"');
    expect(res.text).toContain("width: 37.5%");

    // Vérifier également sur la liste GET /competences
    const listRes = await request(app)
      .get("/competences")
      .set("Cookie", [authCookie]);

    expect(listRes.status).toBe(200);
    expect(listRes.text).toContain("7 h 30 min");
    expect(listRes.text).toContain("12 h 30 min");
    expect(listRes.text).toContain('role="progressbar"');
    expect(listRes.text).toContain('aria-valuenow="7.5"');
  });
});

import { findBadgeBySkillId } from "../src/models/badge.js";
import { updateSkill } from "../src/models/skill.js";

describe("Célébration du cap des 20h et attribution pérenne du badge (Phase 6 - T026)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  it("débloque automatiquement le badge dès 20h franchies, affiche la mascotte et conserve le badge même si le cumul redescend", async () => {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email: "badge-user@example.com",
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    const newRes = await request(app)
      .get("/competences/nouvelle")
      .set("Cookie", [authCookie]);

    const csrf = newRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const createRes = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "Compréhension orale avancée",
        _csrf: csrf,
      });

    const skillUrl = createRes.headers.location!;
    const skillId = skillUrl.split("/").pop()!;

    // 1. Ajouter une séance de 20h (1200 minutes)
    await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "20",
        minutes: "0",
        session_date: "2026-11-28",
        notes: "Franchissement des 20 heures",
        _csrf: csrf,
      });

    const detailRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(detailRes.status).toBe(200);
    // Bloc de célébration avec la mascotte officielle
    expect(detailRes.text).toContain("celebration-box");
    expect(detailRes.text).toContain("Teckel endormi");
    expect(detailRes.text).toContain("Débutant en Compréhension orale avancée");
    expect(detailRes.text).toContain("Obtenu le");

    // Présence dans la liste
    const listRes = await request(app)
      .get("/competences")
      .set("Cookie", [authCookie]);

    expect(listRes.status).toBe(200);
    expect(listRes.text).toContain("badge-tag");
    expect(listRes.text).toContain("Débutant en Compréhension orale avancée");

    // 2. Unicité stricte : ajouter une autre séance au-delà de 20h
    await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "2",
        minutes: "0",
        session_date: "2026-11-29",
        notes: "Pratique additionnelle",
        _csrf: csrf,
      });

    const db = getDatabase();
    const badgesCount = db
      .prepare("SELECT count(*) as count FROM badges WHERE skill_id = ?")
      .get(skillId) as { count: number };
    expect(badgesCount.count).toBe(1);

    const initialBadge = findBadgeBySkillId(skillId);
    expect(initialBadge).not.toBeNull();
    const originalUnlockedAt = initialBadge!.unlockedAt;

    // 3. Immuabilité : supprimer la séance de 20h -> le cumul retombe à 2h (120 min)
    // Récupérer l'id de la séance de 20h
    const sessions = db
      .prepare("SELECT id, duration_minutes FROM practice_sessions WHERE skill_id = ? AND duration_minutes = 1200")
      .all(skillId) as { id: string }[];
    const session20hId = sessions[0]!.id;

    await request(app)
      .post(`/competences/${skillId}/seances/${session20hId}/supprimer`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({ _csrf: csrf });

    const afterDropRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    // Le cumul est retombé à 2h
    expect(afterDropRes.text).toContain("2 h 00 min");
    // MAIS le badge et la célébration restent acquis à vie
    expect(afterDropRes.text).toContain("celebration-box");
    expect(afterDropRes.text).toContain("Débutant en Compréhension orale avancée");

    const badgeAfterDrop = findBadgeBySkillId(skillId);
    expect(badgeAfterDrop).not.toBeNull();
    expect(badgeAfterDrop?.unlockedAt).toBe(originalUnlockedAt);

    // 4. Adaptation dynamique du badge lors du renommage de la compétence
    // On simule une mise à jour du nom de la compétence
    const user = db.prepare("SELECT user_id FROM skills WHERE id = ?").get(skillId) as { user_id: string };
    updateSkill(skillId, user.user_id, { name: "Écoute radio active" });

    const renamedDetailRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(renamedDetailRes.text).toContain("Débutant en Écoute radio active");
  });
});

describe("Modification et suppression sécurisée des compétences (Phase 7 - T029)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function setupSkillWithSessions() {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email: "crud-skill@example.com",
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    const newRes = await request(app)
      .get("/competences/nouvelle")
      .set("Cookie", [authCookie]);

    const csrf = newRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const createRes = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "Vocabulaire thématique",
        description: "Mémorisation active",
        _csrf: csrf,
      });

    const skillUrl = createRes.headers.location!;
    const skillId = skillUrl.split("/").pop()!;

    // Ajouter 2 séances
    await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "1",
        minutes: "0",
        session_date: "2026-11-20",
        _csrf: csrf,
      });

    await request(app)
      .post(`/competences/${skillId}/seances`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        hours: "0",
        minutes: "30",
        session_date: "2026-11-21",
        _csrf: csrf,
      });

    return { authCookie, csrf, skillId };
  }

  it("affiche le formulaire de modification pré-rempli GET /competences/:id/modifier", async () => {
    const { authCookie, skillId } = await setupSkillWithSessions();

    const res = await request(app)
      .get(`/competences/${skillId}/modifier`)
      .set("Cookie", [authCookie]);

    expect(res.status).toBe(200);
    expect(res.text).toContain("Modifier la compétence");
    expect(res.text).toContain("Vocabulaire thématique");
    expect(res.text).toContain("Mémorisation active");
    expect(res.text).toContain(`action="/competences/${skillId}/modifier"`);
    expect(res.text).toContain('name="_csrf"');
  });

  it("met à jour la compétence via POST /competences/:id/modifier et gère la validation", async () => {
    const { authCookie, csrf, skillId } = await setupSkillWithSessions();

    // Rejet si nom vide (422)
    const emptyRes = await request(app)
      .post(`/competences/${skillId}/modifier`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "   ",
        _csrf: csrf,
      });

    expect(emptyRes.status).toBe(422);
    expect(emptyRes.text).toContain("Le nom de la compétence est requis.");

    // Mise à jour valide -> 303
    const updateRes = await request(app)
      .post(`/competences/${skillId}/modifier`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: "Vocabulaire et expressions",
        description: "Description enrichie",
        _csrf: csrf,
      });

    expect(updateRes.status).toBe(303);
    expect(updateRes.headers.location).toBe(`/competences/${skillId}`);

    const detailRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(detailRes.text).toContain("Vocabulaire et expressions");
    expect(detailRes.text).toContain("Description enrichie");
  });

  it("affiche l'écran intermédiaire de confirmation GET /competences/:id/supprimer sans boîte modale JS", async () => {
    const { authCookie, skillId } = await setupSkillWithSessions();

    const res = await request(app)
      .get(`/competences/${skillId}/supprimer`)
      .set("Cookie", [authCookie]);

    expect(res.status).toBe(200);
    expect(res.text).toContain("Supprimer la compétence");
    expect(res.text).toContain("2 séance");
    expect(res.text).toContain(`action="/competences/${skillId}/supprimer"`);
    expect(res.text).toContain(`href="/competences/${skillId}"`);
    expect(res.text).toContain("Annuler");
    // SSR pur : aucune mention de script client, confirm() ou window.alert
    expect(res.text).not.toContain("<script");
    expect(res.text).not.toContain("window.confirm");
  });

  it("supprime définitivement la compétence et ses séances en cascade atomique POST /competences/:id/supprimer", async () => {
    const { authCookie, csrf, skillId } = await setupSkillWithSessions();

    const delRes = await request(app)
      .post(`/competences/${skillId}/supprimer`)
      .set("Cookie", [authCookie])
      .type("form")
      .send({ _csrf: csrf });

    expect(delRes.status).toBe(303);
    expect(delRes.headers.location).toBe("/competences");

    // Vérification de la cascade atomique SQLite
    const db = getDatabase();
    const skillsCount = db.prepare("SELECT count(*) as count FROM skills WHERE id = ?").get(skillId) as { count: number };
    const sessionsCount = db.prepare("SELECT count(*) as count FROM practice_sessions WHERE skill_id = ?").get(skillId) as { count: number };
    expect(skillsCount.count).toBe(0);
    expect(sessionsCount.count).toBe(0);

    // Accès ultérieur à la fiche -> 404
    const getDeletedRes = await request(app)
      .get(`/competences/${skillId}`)
      .set("Cookie", [authCookie]);

    expect(getDeletedRes.status).toBe(404);
  });
});

describe("Étanchéité absolue des données et contrôle d'accès strict (Phase 8 - T035)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function createTwoUsersWithData() {
    // Utilisateur A
    const regARes = await request(app).get("/inscription");
    const cookieA = regARes.headers["set-cookie"]?.[0] || "";
    const csrfA = regARes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postARes = await request(app)
      .post("/inscription")
      .set("Cookie", [cookieA])
      .type("form")
      .send({
        email: "alice@example.com",
        password: "MonMotDePasse123",
        _csrf: csrfA,
      });

    const authA = postARes.headers["set-cookie"]?.[0] || cookieA;

    const newResA = await request(app)
      .get("/competences/nouvelle")
      .set("Cookie", [authA]);
    const csrfActionA = newResA.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const createSkillARes = await request(app)
      .post("/competences")
      .set("Cookie", [authA])
      .type("form")
      .send({
        name: "Compétence Alice",
        _csrf: csrfActionA,
      });

    const skillAId = createSkillARes.headers.location!.split("/").pop()!;

    // Ajouter une séance pour Alice
    await request(app)
      .post(`/competences/${skillAId}/seances`)
      .set("Cookie", [authA])
      .type("form")
      .send({
        hours: "1",
        minutes: "0",
        session_date: "2026-11-20",
        notes: "Notes secrètes Alice",
        _csrf: csrfActionA,
      });

    const detailARes = await request(app)
      .get(`/competences/${skillAId}`)
      .set("Cookie", [authA]);
    const sessionMatchA = detailARes.text.match(
      new RegExp(`/competences/${skillAId}/seances/([0-9a-f-]+)/modifier`)
    );
    const sessionAId = sessionMatchA![1];

    // Utilisateur B
    const regBRes = await request(app).get("/inscription");
    const cookieB = regBRes.headers["set-cookie"]?.[0] || "";
    const csrfB = regBRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postBRes = await request(app)
      .post("/inscription")
      .set("Cookie", [cookieB])
      .type("form")
      .send({
        email: "bob@example.com",
        password: "MonMotDePasse123",
        _csrf: csrfB,
      });

    const authB = postBRes.headers["set-cookie"]?.[0] || cookieB;

    const listBRes = await request(app)
      .get("/competences")
      .set("Cookie", [authB]);
    const csrfActionB = listBRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    return { authA, authB, csrfActionB, skillAId, sessionAId };
  }

  it("répond systématiquement par HTTP 404 à toute tentative d'accès par Bob aux ressources d'Alice", async () => {
    const { authB, csrfActionB, skillAId, sessionAId } = await createTwoUsersWithData();

    // 1. Lecture de la compétence d'Alice par Bob
    const r1 = await request(app)
      .get(`/competences/${skillAId}`)
      .set("Cookie", [authB]);
    expect(r1.status).toBe(404);
    expect(r1.text).not.toContain("Compétence Alice");
    expect(r1.text).not.toContain("Notes secrètes");

    // 2. Formulaire de modification de la compétence d'Alice
    const r2 = await request(app)
      .get(`/competences/${skillAId}/modifier`)
      .set("Cookie", [authB]);
    expect(r2.status).toBe(404);

    // 3. Soumission de modification
    const r3 = await request(app)
      .post(`/competences/${skillAId}/modifier`)
      .set("Cookie", [authB])
      .type("form")
      .send({ name: "Piratage", _csrf: csrfActionB });
    expect(r3.status).toBe(404);

    // 4. Formulaire de suppression
    const r4 = await request(app)
      .get(`/competences/${skillAId}/supprimer`)
      .set("Cookie", [authB]);
    expect(r4.status).toBe(404);

    // 5. Soumission de suppression
    const r5 = await request(app)
      .post(`/competences/${skillAId}/supprimer`)
      .set("Cookie", [authB])
      .type("form")
      .send({ _csrf: csrfActionB });
    expect(r5.status).toBe(404);

    // 6. Ajout de séance sur la compétence d'Alice
    const r6 = await request(app)
      .post(`/competences/${skillAId}/seances`)
      .set("Cookie", [authB])
      .type("form")
      .send({
        hours: "2",
        minutes: "0",
        session_date: "2026-11-20",
        _csrf: csrfActionB,
      });
    expect(r6.status).toBe(404);

    // 7. Modification de séance d'Alice
    const r7 = await request(app)
      .get(`/competences/${skillAId}/seances/${sessionAId}/modifier`)
      .set("Cookie", [authB]);
    expect(r7.status).toBe(404);

    const r8 = await request(app)
      .post(`/competences/${skillAId}/seances/${sessionAId}/modifier`)
      .set("Cookie", [authB])
      .type("form")
      .send({
        hours: "3",
        minutes: "0",
        session_date: "2026-11-20",
        _csrf: csrfActionB,
      });
    expect(r8.status).toBe(404);

    // 8. Suppression de séance d'Alice
    const r9 = await request(app)
      .post(`/competences/${skillAId}/seances/${sessionAId}/supprimer`)
      .set("Cookie", [authB])
      .type("form")
      .send({ _csrf: csrfActionB });
    expect(r9.status).toBe(404);

    // 9. Requête JSON -> 404 unifié
    const rJson = await request(app)
      .get(`/competences/${skillAId}`)
      .set("Cookie", [authB])
      .set("Accept", "application/json");
    expect(rJson.status).toBe(404);
    expect(rJson.body).toEqual({ error: "Ressource non trouvée" });
  });

  describe("Calculs de progression en secondes et seuil 20h / 72 000s (005-focus-timer-sessions - T004)", () => {
    it("expose les constantes cibles TARGET_FOCUS_SECONDS = 72_000 et TARGET_FOCUS_MINUTES = 1_200", async () => {
      const skillsModule = await import("../src/services/skills.js");
      expect(skillsModule.TARGET_FOCUS_SECONDS).toBe(72_000);
      expect(skillsModule.TARGET_FOCUS_MINUTES).toBe(1_200);
    });

    it("somme correctement les secondes mixtes (legacy minutes et duration_seconds) avec sumPracticeSecondsBySkillId", async () => {
      const { initDatabase, closeDatabase, getDatabase } = await import("../src/db/client.js");
      const { sumPracticeSecondsBySkillId } = await import("../src/models/practice-session.js");
      initDatabase(":memory:");
      const db = getDatabase();
      const now = new Date().toISOString();

      db.prepare(
        "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
      ).run("u-sec", "sec@example.com", "hash", now, now);
      db.prepare(
        "INSERT INTO skills (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run("sk-sec", "u-sec", "Skill Seconds", null, now, now);

      // Session 1: legacy (duration_seconds = NULL, duration_minutes = 30) -> 30 * 60 = 1800s
      db.prepare(
        "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, NULL, NULL, ?, ?, ?)"
      ).run("s-legacy", "sk-sec", 30, "2026-12-01", now, now);

      // Session 2: focus moderne (duration_seconds = 2450, duration_minutes = 41) -> 2450s
      db.prepare(
        "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run("s-modern", "sk-sec", 41, 2450, "uuid-sec-1", "2026-12-02", now, now);

      const totalSec = sumPracticeSecondsBySkillId("sk-sec");
      expect(totalSec).toBe(1800 + 2450); // 4250s
      closeDatabase();
    });

    it("calcule les indicateurs détaillés de progression en secondes (remainingSeconds, percentage, clampedPercentage, isBadgeUnlocked)", async () => {
      const { calculateProgressDetailed } = await import("../src/services/skills.js");

      // Cas 1 : 0 seconde
      const p0 = calculateProgressDetailed(0, false);
      expect(p0.totalSeconds).toBe(0);
      expect(p0.totalMinutes).toBe(0);
      expect(p0.remainingSeconds).toBe(72_000);
      expect(p0.remainingMinutes).toBe(1_200);
      expect(p0.percentage).toBe(0.0);
      expect(p0.clampedPercentage).toBe(0.0);
      expect(p0.isBadgeUnlocked).toBe(false);

      // Cas 2 : 36 000 secondes (10h, exactement 50%)
      const p50 = calculateProgressDetailed(36_000, false);
      expect(p50.totalSeconds).toBe(36_000);
      expect(p50.totalMinutes).toBe(600);
      expect(p50.remainingSeconds).toBe(36_000);
      expect(p50.remainingMinutes).toBe(600);
      expect(p50.percentage).toBe(50.0);
      expect(p50.clampedPercentage).toBe(50.0);
      expect(p50.isBadgeUnlocked).toBe(false);

      // Cas 3 : 72 000 secondes (20h exactes -> déblocage badge)
      const p100 = calculateProgressDetailed(72_000, true);
      expect(p100.totalSeconds).toBe(72_000);
      expect(p100.totalMinutes).toBe(1_200);
      expect(p100.remainingSeconds).toBe(0);
      expect(p100.remainingMinutes).toBe(0);
      expect(p100.percentage).toBe(100.0);
      expect(p100.clampedPercentage).toBe(100.0);
      expect(p100.isBadgeUnlocked).toBe(true);

      // Cas 4 : 80 000 secondes (dépassement 20h)
      const pOver = calculateProgressDetailed(80_000, true);
      expect(pOver.totalSeconds).toBe(80_000);
      expect(pOver.totalMinutes).toBe(1333);
      expect(pOver.remainingSeconds).toBe(0);
      expect(pOver.remainingMinutes).toBe(0);
      expect(pOver.percentage).toBeGreaterThan(100);
      expect(pOver.clampedPercentage).toBe(100.0);
      expect(pOver.isBadgeUnlocked).toBe(true);
    });
  });
});
