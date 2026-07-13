import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, comparePassword, signToken, requireAuth, requireAdmin, type AuthRequest } from "../lib/auth";
import { logAudit } from "../lib/audit";

const router = Router();

// POST /api/auth/login  — login por username + senha
router.post("/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body as { username?: string; password?: string };

    if (!username || !password) {
      res.status(400).json({ error: "Login e senha são obrigatórios" });
      return;
    }

    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.username, username.trim()));

    if (!user) {
      res.status(401).json({ error: "Credenciais inválidas" });
      return;
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Credenciais inválidas" });
      return;
    }

    const token = signToken({ userId: user.id, username: user.username, role: user.role });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Erro no login");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/auth/users  — criar usuário (somente admin)
router.post("/auth/users", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, username, password, role } = req.body as {
      name?: string; username?: string; password?: string; role?: string;
    };

    if (!name || !username || !password) {
      res.status(400).json({ error: "Nome, login e senha são obrigatórios" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres" });
      return;
    }

    const [existing] = await db.select().from(usersTable)
      .where(eq(usersTable.username, username.trim()));
    if (existing) {
      res.status(400).json({ error: "Este login já está em uso" });
      return;
    }

    const validRoles = ["admin", "operator", "viewer"];
    const userRole = validRoles.includes(role ?? "") ? role! : "operator";

    const passwordHash = await hashPassword(password);
    const [newUser] = await db.insert(usersTable).values({
      name: name.trim(),
      username: username.trim(),
      passwordHash,
      role: userRole as "admin" | "operator" | "viewer",
    }).returning();

    await logAudit(req, "user.create", "user", newUser.id, `Usuário "${newUser.username}" criado`);

    res.status(201).json({
      id: newUser.id,
      name: newUser.name,
      username: newUser.username,
      role: newUser.role,
      createdAt: newUser.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Erro ao criar usuário");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/auth/users  — listar usuários (somente admin)
router.get("/auth/users", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const users = await db.select({
      id: usersTable.id,
      name: usersTable.name,
      username: usersTable.username,
      role: usersTable.role,
      createdAt: usersTable.createdAt,
    }).from(usersTable).orderBy(usersTable.createdAt);

    res.json(users);
  } catch (err) {
    req.log.error({ err }, "Erro ao listar usuários");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// DELETE /api/auth/users/:id  — remover usuário (somente admin, não pode remover a si mesmo)
router.delete("/auth/users/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    if (id === req.user!.userId) {
      res.status(400).json({ error: "Não é possível remover a própria conta" });
      return;
    }

    const [deleted] = await db.delete(usersTable).where(eq(usersTable.id, id)).returning();
    if (!deleted) { res.status(404).json({ error: "Usuário não encontrado" }); return; }

    await logAudit(req, "user.delete", "user", id, `Usuário "${deleted.username}" removido`);

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Erro ao remover usuário");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/auth/me
router.get("/auth/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId));
    if (!user) {
      res.status(401).json({ error: "Usuário não encontrado" });
      return;
    }
    res.json({
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
      createdAt: user.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Erro ao buscar usuário");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;
