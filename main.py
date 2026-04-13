import asyncio
from livekit.agents import Agent, AgentSession, JobContext, WorkerOptions, cli
from livekit.plugins import deepgram, google, cartesia
from dotenv import load_dotenv

# Replit handles secrets automatically, but this ensures they are loaded
load_dotenv()


class AssistantAgent(Agent):
    def __init__(self):
        super().__init__(
            instructions="You are a professional AI Assistant. Keep your answers concise and friendly.",
            stt=deepgram.STT(),       # Ears
            llm=google.LLM(model="gemini-1.5-flash"),  # Brain
            tts=cartesia.TTS(),       # Voice (High quality, low latency)
        )


async def entrypoint(ctx: JobContext):
    # Assemble and start the session
    session = AgentSession()

    await session.start(agent=AssistantAgent(), room=ctx.room)
    await session.say("System online. Hello, I am your AI agent. How can I help you today?")


if __name__ == "__main__":
    # This runs the worker that listens for incoming voice calls
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
