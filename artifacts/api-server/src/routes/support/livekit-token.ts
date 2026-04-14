import { Router } from "express";
import { AccessToken, VideoGrants } from "livekit-server-sdk";
import { CreateLivekitTokenBody } from "@workspace/api-zod";

const router = Router();

router.post("/support/livekit-token", async (req, res) => {
  try {
    const body = CreateLivekitTokenBody.parse(req.body);
    const { roomName, participantName = "user" } = body;

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!apiKey || !apiSecret) {
      return res.status(500).json({ error: "LiveKit credentials not configured" });
    }

    const grants: VideoGrants = {
      roomCreate: false,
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
    res.json({ token: jwt, roomName, livekitUrl });
  } catch (err) {
    req.log.error({ err }, "Failed to generate LiveKit token");
    res.status(500).json({ error: "Failed to generate token" });
  }
});

export default router;
