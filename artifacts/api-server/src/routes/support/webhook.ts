import { Router } from "express";
import { db } from "@workspace/db";
import { supportTickets } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router = Router();

/**
 * GET /support/webhook/tickets
 * Public ticket feed for external agent consoles. Returns all tickets with
 * a callback URL they can use to update status.
 */
router.get("/support/webhook/tickets", async (req, res) => {
  try {
    const tickets = await db
      .select()
      .from(supportTickets)
      .orderBy(desc(supportTickets.createdAt));

    const devDomain = process.env.REPLIT_DEV_DOMAIN;
    const baseUrl =
      process.env.PUBLIC_API_URL ??
      (devDomain ? `https://${devDomain}/api` : `${req.protocol}://${req.get("host")}/api`);

    const enriched = tickets.map((t) => ({
      ...t,
      source: "voice-agent",
      callbackUrl: `${baseUrl}/support/webhook/tickets/${t.id}/status`,
    }));

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch webhook tickets");
    res.status(500).json({ error: "Failed to fetch tickets" });
  }
});

/**
 * POST /support/webhook/tickets/:id/status
 * Called by the external agent console to update a ticket's status.
 * Body: { status: "open" | "in_progress" | "resolved" | "closed", note?: string }
 */
router.post("/support/webhook/tickets/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid ticket id" });

    const { status, note } = req.body as { status?: string; note?: string };
    const validStatuses = ["open", "in_progress", "resolved", "closed"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${validStatuses.join(", ")}` });
    }

    const updates: Record<string, unknown> = { status, updatedAt: new Date() };
    if (note) {
      updates.description = note;
    }

    const [ticket] = await db
      .update(supportTickets)
      .set(updates)
      .where(eq(supportTickets.id, id))
      .returning();

    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    req.log.info({ ticketId: id, status, note }, "Ticket updated via external webhook");
    res.json({ success: true, ticket });
  } catch (err) {
    req.log.error({ err }, "Failed to update ticket via webhook");
    res.status(500).json({ error: "Failed to update ticket" });
  }
});

export default router;
