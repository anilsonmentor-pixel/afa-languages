import logging
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, model_validator

from afa_agent.graph import answer_messages

load_dotenv()

logger = logging.getLogger(__name__)
app = FastAPI(title="AFA Languages Assistant")
INDEX_FILE = Path(__file__).parent / "static" / "index.html"


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=12)

    @model_validator(mode="after")
    def validate_conversation(self):
        if self.messages[-1].role != "user":
            raise ValueError("The last message must be from the user.")
        if sum(len(message.content) for message in self.messages) > 12000:
            raise ValueError("The conversation is too long.")
        return self


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(INDEX_FILE)


@app.post("/api/chat")
def chat(request: ChatRequest):
    try:
        response = answer_messages(
            [message.model_dump() for message in request.messages]
        )
    except RuntimeError as exc:
        if "OPENAI_API_KEY is missing" in str(exc):
            logger.error("OPENAI_API_KEY is not configured.")
            raise HTTPException(
                status_code=503, detail="O serviço ainda não está configurado."
            ) from exc
        logger.exception("Agent configuration error.")
        raise HTTPException(
            status_code=502, detail="Não foi possível gerar uma resposta."
        ) from exc
    except Exception as exc:
        logger.exception("The agent failed to generate a response.")
        raise HTTPException(
            status_code=502, detail="Não foi possível gerar uma resposta."
        ) from exc
    return {"reply": response}
