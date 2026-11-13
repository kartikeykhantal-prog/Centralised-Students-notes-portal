import math 
import os
import json
import fitz  # PyMuPDF
import requests
from google import genai
from google.genai import types
from database import note_chunks_col, pyq_analytics_col

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))


def download_and_extract_pdf(cloudinary_url: str) -> list[dict]:
    """Downloads PDF from Cloudinary into memory and extracts text page by page."""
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
    """Splits page text into overlapping character chunks."""
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return chunks

def process_note_pdf(payload: dict) -> int:
    """Extracts, filters, embeds, and saves Notes/Question Bank PDF chunks."""
    pages = download_and_extract_pdf(payload["cloudinaryUrl"])
    documents_to_insert = []

    # Remove old chunks for this material before re-indexing
    note_chunks_col.delete_many({
        "materialId": payload["materialId"]
    })

    for page in pages:
        # Skip pages containing only headings, headers or footers
        if len(page["text"]) < 150:
            continue

        chunks = chunk_text(page["text"])

        for chunk in chunks:
            emb_res = client.models.embed_content(
                model="gemini-embedding-001",
                contents=chunk,
                config=types.EmbedContentConfig(
                    task_type="RETRIEVAL_DOCUMENT",
                    output_dimensionality=768
                )
            )

            embedding = emb_res.embeddings[0].values
            norm = math.sqrt(sum(value * value for value in embedding))
            embedding = [value / norm for value in embedding] if norm else embedding

            documents_to_insert.append({
                "materialId": payload["materialId"],
                "semester": payload["semester"],
                "subjectCode": payload["subjectCode"].upper(),
                "moduleNumber": payload.get("moduleNumber", 1),
                "pageNumber": page["page_number"],
                "textContent": chunk,
                "embedding": embedding
            })

    if documents_to_insert:
        note_chunks_col.insert_many(documents_to_insert)

    return len(documents_to_insert)

def process_pyq_pdf(payload: dict) -> int:
    """Uses Gemini 2.5 Flash to extract questions, topics, and marks from a PYQ PDF."""
    pages = download_and_extract_pdf(payload["cloudinaryUrl"])
    full_pyq_text = "\n".join([p["text"] for p in pages])
    prompt = f"""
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
    """

    response = client.models.generate_content(
    model="gemini-3.5-flash-lite",
    contents=prompt,
    config=types.GenerateContentConfig(
        response_mime_type="application/json"
    )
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
