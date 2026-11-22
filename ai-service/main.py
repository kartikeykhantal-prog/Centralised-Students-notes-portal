
import traceback
import os
import secrets

from typing import Optional

from fastapi import (
    FastAPI,
    BackgroundTasks,
    HTTPException,
    Depends,
    Header
)

from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ingest_service import process_note_pdf, process_pyq_pdf
from chat_service import answer_student_doubt, answer_general_question
from database import pyq_analytics_col


def verify_internal_key(
    x_ai_service_key: str | None = Header(
        default=None,
        alias="X-AI-Service-Key"
    )
):
    expected_key = os.getenv("AI_SERVICE_API_KEY")

    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="AI service authentication is not configured"
        )

    if (
        not x_ai_service_key
        or not secrets.compare_digest(x_ai_service_key, expected_key)
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized"
        )


app = FastAPI(title="Academic Portal AI Service")


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class IngestPayload(BaseModel):
    materialId: str
    cloudinaryUrl: str
    semester: int
    subjectCode: str
    moduleNumber: Optional[int] = 1
    type: str
    examYear: Optional[int] = 2025


class ChatPayload(BaseModel):
    semester: int
    subjectCode: str
    subjectName: Optional[str] = None
    moduleNumber: Optional[int] = None
    question: str

class GeneralChatMessage(BaseModel):
    role: str
    content: str


class GeneralChatPayload(BaseModel):
    messages: list[GeneralChatMessage]



def run_ingestion_task(payload_dict: dict):
    if payload_dict["type"] in ["note", "question_bank"]:
        process_note_pdf(payload_dict)

    elif payload_dict["type"] == "pyq":
        process_pyq_pdf(payload_dict)


@app.get("/")
async def health_check():
    return {
        "status": "online",
        "service": "Academic Portal AI Microservice"
    }


@app.post(
    "/ai/ingest-material",
    dependencies=[Depends(verify_internal_key)]
)
async def ingest_material(
    payload: IngestPayload,
    background_tasks: BackgroundTasks
):
    background_tasks.add_task(
        run_ingestion_task,
        payload.model_dump()
    )

    return {
        "status": "queued",
        "message": f"Processing {payload.type} in background"
    }


@app.post(
    "/ai/chat",
    dependencies=[Depends(verify_internal_key)]
)
async def chat_with_notes(payload: ChatPayload):
    try:
        return answer_student_doubt(
            semester=payload.semester,
            subject_code=payload.subjectCode,
            subject_name=payload.subjectName,
            module_number=payload.moduleNumber,
            question=payload.question
        )

    except Exception as e:
        print("AI CHAT ERROR:", repr(e), flush=True)
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

@app.post(
    "/ai/general-chat",
    dependencies=[Depends(verify_internal_key)]
)
async def general_chat(payload: GeneralChatPayload):
    try:
        if not payload.messages or len(payload.messages) > 12:
            raise HTTPException(
                status_code=400,
                detail="Please provide between 1 and 12 messages"
            )

        messages = [
            message.model_dump()
            for message in payload.messages
            if message.role in ("user", "assistant")
            and message.content.strip()
        ]

        if not messages:
            raise HTTPException(
                status_code=400,
                detail="A question is required"
            )

        if messages[-1]["role"] != "user":
            raise HTTPException(
                status_code=400,
                detail="The latest message must be a user question"
            )

        return answer_general_question(messages)

    except HTTPException:
        raise
    except Exception as error:
        print("GENERAL AI CHAT ERROR:", repr(error), flush=True)
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail="Unable to generate an AI response"
        )
    


@app.get(
    "/ai/important-topics",
    dependencies=[Depends(verify_internal_key)]
)
async def get_important_topics(
    semester: int,
    subjectCode: str,
    moduleNumber: Optional[int] = None
):
    query = {
        "semester": semester,
        "subjectCode": subjectCode.upper()
    }

    if moduleNumber:
        query["moduleNumber"] = moduleNumber

    topics = list(
        pyq_analytics_col.find(query, {"_id": 0})
        .sort("frequencyCount", -1)
        .limit(15)
    )

    return {
        "subjectCode": subjectCode.upper(),
        "importantTopics": topics
    }
