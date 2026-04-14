import { Router } from "express";
import { AccessToken, VideoGrants } from "livekit-server-sdk";
import { CreateLivekitTokenBody } from "@workspace/api-zod";
import { db, conversations } from "@workspace/db";

const router = Router();

router.post("/support/livekit-token", async (req, res) => {
  try {
    const body = CreateLivekitTokenBody.parse(req.body);
    const { participantName = "user" } = body;

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!apiKey || !apiSecret) {
      return res.status(500).json({ error: "LiveKit credentials not configured" });
    }

    const callTitle = `Live Support Call – ${new Date().toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    const [conv] = await db
      .insert(conversations)
      .values({ title: callTitle, status: "open" })
      .returning();

    const roomName = `conv-${conv.id}`;

    const grants: VideoGrants = {
      roomCreate: true,
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
    };

    const token = new AccessToken(apiKey, apiSecret, {
      identity: participantName,
      ttl: "1h",
    });
    token.addGrant(grants);

    const jwt = await token.toJwt();
    const livekitUrl = process.env.LIVEKIT_URL ?? "";
    res.json({ token: jwt, roomName, livekitUrl, conversationId: conv.id });
  } catch (err) {
    const isZodErr = typeof err === "object" && err !== null && Array.isArray((err as Record<string, unknown>).issues);
    if (isZodErr) {
      return res.status(400).json({ error: "Invalid request body" });
    }
    req.log.error({ err }, "Failed to generate LiveKit token");
    res.status(500).json({ error: "Failed to generate token" });
  }
});

export default router;
