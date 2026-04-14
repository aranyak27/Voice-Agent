import { Router } from "express";
import { readFile, writeFile } from "fs/promises";
import { join } from "path";

const router = Router();

const CONFIG_PATH = join(process.cwd(), "../../config/agent_config.yaml");
const KB_PATH = join(process.cwd(), "../../config/knowledge_base.md");

router.get("/support/config", async (req, res) => {
  try {
    const [config, knowledgeBase] = await Promise.all([
      readFile(CONFIG_PATH, "utf-8").catch(() => ""),
      readFile(KB_PATH, "utf-8").catch(() => ""),
    ]);
    res.json({ config, knowledgeBase });
  } catch (err) {
    req.log.error({ err }, "Failed to read config");
    res.status(500).json({ error: "Failed to read config" });
  }
});

router.put("/support/config", async (req, res) => {
  try {
    const { config, knowledgeBase } = req.body as { config?: string; knowledgeBase?: string };

    await Promise.all([
      config !== undefined ? writeFile(CONFIG_PATH, config, "utf-8") : Promise.resolve(),
      knowledgeBase !== undefined ? writeFile(KB_PATH, knowledgeBase, "utf-8") : Promise.resolve(),
    ]);

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to write config");
    res.status(500).json({ error: "Failed to write config" });
  }
});

export default router;
