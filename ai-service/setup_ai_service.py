import os
import sys
import subprocess
from pathlib import Path

PROJECT_DIR = Path("ai-service")

FILES = {
    "requirements.txt": """fastapi==0.115.0
uvicorn==0.30.6
pymongo==4.9.1
pymupdf==1.24.10
requests==2.32.3
groq==0.11.0
google-generativeai==0.8.3
python-dotenv==1.0.1
pydantic==2.9.2
""",

    ".env": """MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
DB_NAME=academic_portal
GROQ_API_KEY=gsk_paste_your_groq_key_here
GEMINI_API_KEY=AIzaSy_paste_your_gemini_key_here
""",

    "database.py": """import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

client = MongoClient(os.getenv("MONGODB_URI"))
db = client[os.getenv("DB_NAME", "academic_portal")]

# Collections managed by the AI service
note_chunks_col = db["notechunks"]       # Stores text chunks + 768-dim embeddings
pyq_analytics_col = db["pyqanalytics"]   # Stores extracted PYQ topics & frequency
chat_cache_col = db["chatcache"]         # Caches answers to save API quota during exams
""",

    "ingest_service.py": """import os
import json
import fitz  # PyMuPDF
import requests
import google.generativeai as genai
from database import note_chunks_col, pyq_analytics_col

genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

def download_and_extract_pdf(cloudinary_url: str) -> list[dict]:
    \"\"\"Downloads PDF from Cloudinary into memory and extracts text page by page.\"\"\"
    response = requests.get(cloudinary_url, timeout=30)
    response.raise_for_status()
    
    pdf_document = fitz.open(stream=response.content, filetype="pdf")
    pages = []
    for page_num in range(len(pdf_document)):
        text = pdf_document[page_num].get_text("text").strip()
        if text:
            pages.append({"page_number": page_num + 1, "text": text})
    return pages

def chunk_text(text: str, chunk_size: int = 1200, overlap: int = 200) -> list[str]:
    \"\"\"Splits page text into overlapping character chunks.\"\"\"
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return chunks

def process_note_pdf(payload: dict) -> int:
    \"\"\"Extracts text from Notes/Question Bank PDF, embeds via Gemini, and saves to MongoDB.\"\"\"
    pages = download_and_extract_pdf(payload["cloudinaryUrl"])
    documents_to_insert = []

    for page in pages:
        chunks = chunk_text(page["text"])
        for chunk in chunks:
            emb_res = genai.embed_content(
                model="models/text-embedding-004",
                content=chunk,
                task_type="retrieval_document"
            )
            documents_to_insert.append({
                "materialId": payload["materialId"],
                "semester": payload["semester"],
                "subjectCode": payload["subjectCode"].upper(),
                "moduleNumber": payload.get("moduleNumber", 1),
                "pageNumber": page["page_number"],
                "textContent": chunk,
                "embedding": emb_res["embedding"]
            })

    if documents_to_insert:
        note_chunks_col.insert_many(documents_to_insert)
    return len(documents_to_insert)

def process_pyq_pdf(payload: dict) -> int:
    \"\"\"Uses Gemini 2.5 Flash to extract questions, topics, and marks from a PYQ PDF.\"\"\"
    pages = download_and_extract_pdf(payload["cloudinaryUrl"])
    full_pyq_text = "\\n".join([p["text"] for p in pages])

    model = genai.GenerativeModel("gemini-2.5-flash")
    prompt = f\"\"\"
    Analyze this university Previous Year Question Paper for subject {payload['subjectCode']}.
    Extract every distinct question and map it to its core academic topic name, module number (1 to 5), and marks.
    Return ONLY a valid JSON array of objects with this exact schema:
    [
      {{
        "topicName": "Short standardized topic name (e.g., Deadlock Avoidance - Banker's Algorithm)",
        "moduleNumber": 3,
        "marks": 10,
        "questionText": "Exact question asked in the paper"
      }}
    ]
    QUESTION PAPER TEXT:
    {full_pyq_text[:25000]}
    \"\"\"

    response = model.generate_content(
        prompt,
        generation_config={"response_mime_type": "application/json"}
    )
    extracted_items = json.loads(response.text)
    exam_year = payload.get("examYear", 2025)

    for item in extracted_items:
        pyq_analytics_col.update_one(
            {
                "semester": payload["semester"],
                "subjectCode": payload["subjectCode"].upper(),
                "topicName": item["topicName"]
            },
            {
                "$set": {"moduleNumber": item.get("moduleNumber", 1)},
                "$inc": {"frequencyCount": 1},
                "$addToSet": {
                    "yearsAsked": exam_year,
                    "sampleQuestions": item["questionText"]
                },
                "$max": {"maxMarks": item.get("marks", 8)}
            },
            upsert=True
        )
    return len(extracted_items)
""",

    "chat_service.py": """import os
from groq import Groq
import google.generativeai as genai
from database import note_chunks_col, pyq_analytics_col, chat_cache_col

groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

def normalize_question(q: str) -> str:
    return " ".join(q.lower().strip().split())

def answer_student_doubt(semester: int, subject_code: str, module_number: int | None, question: str) -> dict:
    subject_code = subject_code.upper()
    norm_q = normalize_question(question)

    # 1. Check MongoDB Cache first
    cached = chat_cache_col.find_one({
        "semester": semester,
        "subjectCode": subject_code,
        "normalizedQuestion": norm_q
    })
    if cached:
        return {
            "answer": cached["answer"],
            "sources": cached["sources"],
            "pyqInsights": cached["pyqInsights"],
            "cached": True
        }

    # 2. Embed the student's question
    emb_res = genai.embed_content(
        model="models/text-embedding-004",
        content=question,
        task_type="retrieval_query"
    )
    query_vector = emb_res["embedding"]

    # 3. Filter strictly by Student's Semester and Subject Code
    vector_filter = {"semester": semester, "subjectCode": subject_code}
    if module_number:
        vector_filter["moduleNumber"] = module_number

    pipeline = [
        {
            "$vectorSearch": {
                "index": "vector_index",
                "path": "embedding",
                "queryVector": query_vector,
                "numCandidates": 40,
                "limit": 4,
                "filter": vector_filter
            }
        },
        {
            "$project": {
                "_id": 0,
                "pageNumber": 1,
                "moduleNumber": 1,
                "textContent": 1
            }
        }
    ]
    retrieved_chunks = list(note_chunks_col.aggregate(pipeline))

    # 4. Fetch Top Repeated PYQ Topics for this Subject/Module
    pyq_query = {"semester": semester, "subjectCode": subject_code}
    if module_number:
        pyq_query["moduleNumber"] = module_number

    pyq_topics = list(
        pyq_analytics_col.find(pyq_query, {"_id": 0})
        .sort("frequencyCount", -1)
        .limit(5)
    )

    # 5. Build Grounded Prompt
    notes_context = "\\n\\n".join(
        [f"[Module {c.get('moduleNumber')}, Page {c.get('pageNumber')}]: {c['textContent']}" for c in retrieved_chunks]
    ) or "No direct note chunks found; explain based on standard university curriculum."

    system_prompt = f\"\"\"You are a friendly college AI Study Assistant for Semester {semester} ({subject_code}).
1. Explain the student's doubt clearly using the FACULTY NOTES below. Use bullet points and simple analogies.
2. Check the PYQ EXAM STATS below. If the student's topic matches or relates to a past exam question, explicitly highlight its exam importance (how many times it was asked, years, and marks) and tell them key points to write in the exam.

FACULTY NOTES:
{notes_context}

PYQ EXAM STATS:
{pyq_topics}\"\"\"

    # 6. Call Groq (Primary: 14,400 RPD) with Automatic Fallback to Gemini 2.5 Flash
    try:
        chat_completion = groq_client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": question}
            ],
            temperature=0.3,
            max_tokens=900
        )
        answer_text = chat_completion.choices[0].message.content
    except Exception:
        fallback_model = genai.GenerativeModel("gemini-2.5-flash")
        resp = fallback_model.generate_content(f"{system_prompt}\\n\\nStudent Question: {question}")
        answer_text = resp.text

    sources = [{"module": c.get("moduleNumber"), "page": c.get("pageNumber")} for c in retrieved_chunks]

    # 7. Save to Cache for future students
    chat_cache_col.insert_one({
        "semester": semester,
        "subjectCode": subject_code,
        "normalizedQuestion": norm_q,
        "answer": answer_text,
        "sources": sources,
        "pyqInsights": pyq_topics
    })

    return {
        "answer": answer_text,
        "sources": sources,
        "pyqInsights": pyq_topics,
        "cached": False
    }
""",

    "main.py": """from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from ingest_service import process_note_pdf, process_pyq_pdf
from chat_service import answer_student_doubt
from database import pyq_analytics_col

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
    type: str  # "note", "question_bank", or "pyq"
    examYear: Optional[int] = 2025

class ChatPayload(BaseModel):
    semester: int
    subjectCode: str
    moduleNumber: Optional[int] = None
    question: str

def run_ingestion_task(payload_dict: dict):
    if payload_dict["type"] in ["note", "question_bank"]:
        process_note_pdf(payload_dict)
    elif payload_dict["type"] == "pyq":
        process_pyq_pdf(payload_dict)

@app.get("/")
async def health_check():
    return {"status": "online", "service": "Academic Portal AI Microservice"}

@app.post("/ai/ingest-material")
async def ingest_material(payload: IngestPayload, background_tasks: BackgroundTasks):
    background_tasks.add_task(run_ingestion_task, payload.model_dump())
    return {"status": "queued", "message": f"Processing {payload.type} in background"}

@app.post("/ai/chat")
async def chat_with_notes(payload: ChatPayload):
    try:
        return answer_student_doubt(
            semester=payload.semester,
            subject_code=payload.subjectCode,
            module_number=payload.moduleNumber,
            question=payload.question
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/ai/important-topics")
async def get_important_topics(semester: int, subjectCode: str, moduleNumber: Optional[int] = None):
    query = {"semester": semester, "subjectCode": subjectCode.upper()}
    if moduleNumber:
        query["moduleNumber"] = moduleNumber

    topics = list(
        pyq_analytics_col.find(query, {"_id": 0})
        .sort("frequencyCount", -1)
        .limit(15)
    )
    return {"subjectCode": subjectCode.upper(), "importantTopics": topics}
"""
}

def build_project():
    print("🚀 Creating 'ai-service' directory and files...")
    PROJECT_DIR.mkdir(exist_ok=True)

    for filename, content in FILES.items():
        file_path = PROJECT_DIR / filename
        file_path.write_text(content.strip() + "\n", encoding="utf-8")
        print(f"  ✅ Created {file_path}")

    venv_dir = PROJECT_DIR / "venv"
    print("\n📦 Creating Python virtual environment (venv)...")
    subprocess.run([sys.executable, "-m", "venv", str(venv_dir)], check=True)

    pip_exe = venv_dir / ("Scripts/pip.exe" if os.name == "nt" else "bin/pip")
    req_file = PROJECT_DIR / "requirements.txt"

    print("⬇️  Installing dependencies (FastAPI, PyMuPDF, Groq, Gemini, PyMongo)...")
    subprocess.run([str(pip_exe), "install", "-r", str(req_file)], check=True)

    print("\n🎉 Setup Complete! Run these commands to start your AI server:")
    if os.name == "nt":
        print("  cd ai-service")
        print("  .\\venv\\Scripts\\activate")
        print("  uvicorn main:app --reload --port 8000")
    else:
        print("  cd ai-service")
        print("  source venv/bin/activate")
        print("  uvicorn main:app --reload --port 8000")

if __name__ == "__main__":
    build_project()