import { Router } from "express";
import { db } from "@workspace/db";
import { supportTickets } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import {
  CreateSupportTicketBody,
  UpdateSupportTicketBody,
  GetSupportTicketParams,
  UpdateSupportTicketParams,
  DeleteSupportTicketParams,
} from "@workspace/api-zod";

const router = Router();

function isZodError(err: unknown): err is { issues: unknown[] } {
  return typeof err === "object" && err !== null && Array.isArray((err as Record<string, unknown>).issues);
}

router.get("/support/tickets", async (req, res) => {
  try {
    const tickets = await db
      .select()
      .from(supportTickets)
      .orderBy(desc(supportTickets.createdAt));
    res.json(tickets);
  } catch (err) {
    req.log.error({ err }, "Failed to list tickets");
    res.status(500).json({ error: "Failed to list tickets" });
  }
});

router.post("/support/tickets", async (req, res) => {
  try {
    const body = CreateSupportTicketBody.parse(req.body);
    const [ticket] = await db
      .insert(supportTickets)
      .values({
        title: body.title,
        description: body.description ?? "",
        priority: (body.priority as string | undefined) ?? "medium",
        status: (body.status as string | undefined) ?? "open",
        conversationId: body.conversationId ?? null,
      })
      .returning();
    res.status(201).json(ticket);
  } catch (err) {
    if (isZodError(err)) {
      return res.status(400).json({ error: "Invalid request body", issues: err.issues });
    }
    req.log.error({ err }, "Failed to create ticket");
    res.status(500).json({ error: "Failed to create ticket" });
  }
});

router.get("/support/tickets/:id", async (req, res) => {
  try {
    const { id } = GetSupportTicketParams.parse({ id: Number(req.params.id) });
    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.id, id));

    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    res.json(ticket);
  } catch (err) {
    if (isZodError(err)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }
    req.log.error({ err }, "Failed to get ticket");
    res.status(500).json({ error: "Failed to get ticket" });
  }
});

router.patch("/support/tickets/:id", async (req, res) => {
  try {
    const { id } = UpdateSupportTicketParams.parse({ id: Number(req.params.id) });
    const updates = UpdateSupportTicketBody.parse(req.body);

    const [ticket] = await db
      .update(supportTickets)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(supportTickets.id, id))
      .returning();

    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    res.json(ticket);
  } catch (err) {
    if (isZodError(err)) {
      return res.status(400).json({ error: "Invalid request", issues: err.issues });
    }
    req.log.error({ err }, "Failed to update ticket");
    res.status(500).json({ error: "Failed to update ticket" });
  }
});

router.delete("/support/tickets/:id", async (req, res) => {
  try {
    const { id } = DeleteSupportTicketParams.parse({ id: Number(req.params.id) });
    const [ticket] = await db
      .delete(supportTickets)
      .where(eq(supportTickets.id, id))
      .returning();

    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    res.status(204).send();
  } catch (err) {
    if (isZodError(err)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }
    req.log.error({ err }, "Failed to delete ticket");
    res.status(500).json({ error: "Failed to delete ticket" });
  }
});

router.post("/support/escalate", async (req, res) => {
  req.log.info({ body: req.body }, "Escalation requested");
  res.status(200).json({ success: true, message: "Escalation logged" });
});

export default router;
