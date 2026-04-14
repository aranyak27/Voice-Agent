import { Router, type IRouter } from "express";
import healthRouter from "./health";
import openaiConversationsRouter from "./openai/conversations";
import supportTicketsRouter from "./support/tickets";
import supportConfigRouter from "./support/config";
import livekitTokenRouter from "./support/livekit-token";
import webhookRouter from "./support/webhook";

const router: IRouter = Router();

router.use(healthRouter);
router.use(openaiConversationsRouter);
router.use(supportTicketsRouter);
router.use(supportConfigRouter);
router.use(livekitTokenRouter);
router.use(webhookRouter);

export default router;
