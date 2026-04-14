import asyncio
import os
import re
import httpx
import yaml
from pathlib import Path
from livekit.agents import Agent, AgentSession, JobContext, WorkerOptions, cli
from livekit.agents.llm import function_tool
from livekit.plugins import deepgram, cartesia
from livekit.plugins import openai as openai_plugin
from dotenv import load_dotenv

load_dotenv()

CONFIG_PATH = Path(__file__).parent / "config" / "agent_config.yaml"
KB_PATH = Path(__file__).parent / "config" / "knowledge_base.md"
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:8080/api")


def load_config() -> dict:
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH, "r") as f:
            return yaml.safe_load(f) or {}
    return {}


def load_knowledge_base() -> str:
    if KB_PATH.exists():
        return KB_PATH.read_text()
    return ""


def build_instructions(cfg: dict, knowledge_base: str) -> str:
    company = cfg.get("company", {})
    agent_cfg = cfg.get("agent", {})
    support_cfg = cfg.get("support", {})

    company_name = company.get("name", "the company")
    agent_name = agent_cfg.get("name", "Aria")
    persona = agent_cfg.get("persona", "You are a helpful customer support agent.")
    tone = agent_cfg.get("tone", "professional and friendly")
    escalation_triggers = support_cfg.get("escalation_triggers", [])
    max_turns = support_cfg.get("max_turns_before_escalation", 8)

    instructions = f"""
{persona}

## Your Role
You are {agent_name}, a customer support voice agent for {company_name}.
Tone: {tone}.

## Guidelines
- Listen carefully before responding. Let the customer finish speaking.
- Keep responses under 3 sentences unless more detail is truly needed.
- If you don't know an answer, say so honestly and offer to create a ticket.
- Never make up information about {company_name}'s products, pricing, or policies.
- After resolving an issue or after {max_turns} turns without resolution, proactively ask:
  "Is there anything else I can help you with today?"

## Creating Tickets — IMPORTANT
You MUST call create_support_ticket whenever ANY of these are true:
- The customer reports a bug, error, or technical problem
- The customer mentions billing, refunds, charges, or payments
- The customer has a complaint or issue you cannot resolve immediately
- You are about to escalate to a human
Always create a ticket FIRST, then tell the customer their ticket number.

## Escalation
If the customer says any of these (or similar): {', '.join(f'"{t}"' for t in escalation_triggers)},
FIRST call create_support_ticket to log the issue, THEN call escalate_to_human.

## Knowledge Base
Use the following information to answer questions accurately:

{knowledge_base}
""".strip()
    return instructions


class CustomerSupportAgent(Agent):
    def __init__(self, instructions: str, api_base: str, conversation_id: int | None):
        self._api_base = api_base
        self._conversation_id = conversation_id
        self._ticket_ids: list[int] = []
        self._escalated = False

        super().__init__(
            instructions=instructions,
            stt=deepgram.STT(),
            llm=openai_plugin.LLM(
                model="gpt-4o-mini",
                base_url=os.getenv("AI_INTEGRATIONS_OPENAI_BASE_URL"),
                api_key=os.getenv("AI_INTEGRATIONS_OPENAI_API_KEY"),
            ),
            tts=cartesia.TTS(),
        )

    async def _create_ticket(self, title: str, description: str, priority: str = "medium") -> int | None:
        """Internal helper — creates a ticket and returns its ID, or None on failure."""
        payload: dict = {
            "title": title,
            "description": description,
            "priority": priority,
        }
        if self._conversation_id:
            payload["conversationId"] = self._conversation_id
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.post(f"{self._api_base}/support/tickets", json=payload)
                r.raise_for_status()
                ticket = r.json()
                ticket_id = ticket.get("id")
                if isinstance(ticket_id, int):
                    self._ticket_ids.append(ticket_id)
                return ticket_id
        except Exception:
            return None

    @function_tool
    async def create_support_ticket(
        self,
        title: str,
        description: str,
        priority: str = "medium",
    ) -> str:
        """
        Create a support ticket in the system. Use this when the customer reports
        an issue that cannot be resolved immediately in this conversation.

        Args:
            title: Short summary of the issue (under 80 characters)
            description: Detailed description of the problem the customer is experiencing
            priority: Ticket priority — one of: low, medium, high
        """
        ticket_id = await self._create_ticket(title, description, priority)
        if ticket_id is not None:
            return (
                f"Ticket #{ticket_id} created successfully with {priority} priority. "
                f"The customer will receive follow-up within the standard SLA."
            )
        return "Failed to create ticket. Please ask the customer to contact support via email directly."

    @function_tool
    async def escalate_to_human(self, reason: str) -> str:
        """
        Escalate the conversation to a human support agent.
        Use this when the customer explicitly requests a human, or when the issue
        cannot be resolved through this conversation.
        IMPORTANT: Always call create_support_ticket first before calling this.

        Args:
            reason: Brief reason for escalation
        """
        self._escalated = True

        # Auto-create a ticket if none was created yet (safety net)
        if not self._ticket_ids:
            await self._create_ticket(
                title=f"Escalation: {reason[:75]}",
                description=reason,
                priority="high",
            )

        payload: dict = {"reason": reason}
        if self._conversation_id:
            payload["conversationId"] = self._conversation_id

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                await client.post(f"{self._api_base}/support/escalate", json=payload)
        except Exception:
            pass

        ticket_note = f" (Ticket #{self._ticket_ids[-1]})" if self._ticket_ids else ""
        return (
            f"Escalation has been logged{ticket_note}. A human specialist will contact the customer "
            "via their registered email within 1 business hour. "
            "Please let the customer know their ticket number and say goodbye warmly."
        )

    @function_tool
    async def search_knowledge_base(self, query: str) -> str:
        """
        Search the knowledge base for information relevant to the customer's question.
        Use this before saying you don't know something.

        Args:
            query: The topic or question to look up
        """
        kb = load_knowledge_base()
        if not kb:
            return "Knowledge base is empty."

        query_lower = query.lower()
        lines = kb.split("\n")
        relevant_sections: list[str] = []
        current_section: list[str] = []
        section_relevant = False

        for line in lines:
            if line.startswith("## ") or line.startswith("### "):
                if section_relevant and current_section:
                    relevant_sections.append("\n".join(current_section))
                current_section = [line]
                words = re.sub(r"[^\w\s]", "", query_lower).split()
                section_relevant = any(w in line.lower() for w in words if len(w) > 3)
            else:
                current_section.append(line)
                words = re.sub(r"[^\w\s]", "", query_lower).split()
                if any(w in line.lower() for w in words if len(w) > 3):
                    section_relevant = True

        if section_relevant and current_section:
            relevant_sections.append("\n".join(current_section))

        if relevant_sections:
            return "\n\n---\n\n".join(relevant_sections[:3])

        return (
            "No specific information found in the knowledge base for that query. "
            "Use your best judgment or offer to create a support ticket."
        )

    async def finalize_conversation(self, session: "AgentSession") -> None:
        """Called when the session ends. Updates conversation status and summary."""
        if not self._conversation_id:
            return

        status = "escalated" if self._escalated else "resolved"

        ticket_note = ""
        if self._ticket_ids:
            ids = ", ".join(f"#{tid}" for tid in self._ticket_ids)
            ticket_note = f" Support ticket(s) created: {ids}."

        try:
            history = session.history
            turn_count = len([m for m in history.messages if m.role == "user"]) if history else 0
        except Exception:
            turn_count = 0

        summary = (
            f"Live support call with {turn_count} customer turn(s)."
            f"{ticket_note}"
            f" Call {status}."
        )

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                await client.patch(
                    f"{self._api_base}/openai/conversations/{self._conversation_id}",
                    json={"status": status, "summary": summary},
                )
        except Exception as e:
            print(f"[agent] Failed to finalize conversation: {e}")


async def entrypoint(ctx: JobContext):
    cfg = load_config()
    knowledge_base = load_knowledge_base()
    instructions = build_instructions(cfg, knowledge_base)

    agent_cfg = cfg.get("agent", {})
    greeting = agent_cfg.get(
        "greeting",
        "Hello! You've reached customer support. How can I help you today?"
    )

    await ctx.connect()

    conversation_id: int | None = None
    room_name = ctx.room.name if ctx.room else None

    if room_name and room_name.startswith("conv-"):
        try:
            parts = room_name.split("-")
            conversation_id = int(parts[1])
        except (IndexError, ValueError):
            pass

    agent = CustomerSupportAgent(
        instructions=instructions,
        api_base=API_BASE_URL,
        conversation_id=conversation_id,
    )

    session = AgentSession()
    await session.start(agent=agent, room=ctx.room)
    await session.say(greeting)

    await session.wait_for_inactive()
    await agent.finalize_conversation(session)


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
