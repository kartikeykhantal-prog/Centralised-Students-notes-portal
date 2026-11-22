
import os
import math
import time
import re

from groq import Groq
from google import genai
from google.genai import types

from database import note_chunks_col, pyq_analytics_col, chat_cache_col


groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))


def normalize_question(q: str) -> str:
    return " ".join(q.lower().strip().split())


def clean_markdown_response(content: str) -> str:
    """Normalize malformed Markdown without modifying code blocks."""

    if not content:
        return ""

    parts = content.split("```")

    for i in range(0, len(parts), 2):
        text = parts[i]

        # Remove one or more backslashes before Markdown table pipes.
        text = re.sub(r"\\+\|", "|", text)

        # Fix escaped HTML line-break tags.
        text = re.sub(r"\\+<br\s*/?>", "\n", text, flags=re.IGNORECASE)

        # Fix ordinary HTML line-break tags.
        text = re.sub(r"<br\s*/?>", "\n", text, flags=re.IGNORECASE)

        # Remove unnecessary backslashes at line endings.
        text = text.replace("\\\n", "\n")

        parts[i] = text

    return "```".join(parts)


def answer_student_doubt(
    semester: int,
    subject_code: str,
    module_number: int | None,
    question: str,
    subject_name: str | None = None
) -> dict:

    subject_code = subject_code.upper()
    subject_name = subject_name or subject_code
    norm_q = normalize_question(question)

    # 1. Check MongoDB Cache first.
    # Prompt version 7 prevents old subject-name-less answers being reused.
    cached = chat_cache_col.find_one({
        "semester": semester,
        "subjectCode": subject_code,
        "moduleNumber": module_number,
        "normalizedQuestion": norm_q,
        "promptVersion": 7
    })

    if cached:
        return {
            "answer": clean_markdown_response(cached["answer"]),
            "sources": cached["sources"],
            "pyqInsights": cached["pyqInsights"],
            "cached": True
        }

    # 2. Embed the student's question.
    emb_res = client.models.embed_content(
        model="gemini-embedding-001",
        contents=question,
        config=types.EmbedContentConfig(
            task_type="RETRIEVAL_QUERY",
            output_dimensionality=768
        )
    )

    query_vector = emb_res.embeddings[0].values

    norm = math.sqrt(sum(value * value for value in query_vector))

    query_vector = (
        [value / norm for value in query_vector]
        if norm
        else query_vector
    )

    # 3. Filter strictly by student's Semester and Subject Code.
    vector_filter = {
        "semester": semester,
        "subjectCode": subject_code
    }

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

    # 4. Fetch top repeated PYQ topics for this subject/module.
    pyq_query = {
        "semester": semester,
        "subjectCode": subject_code
    }

    if module_number:
        pyq_query["moduleNumber"] = module_number

    pyq_topics = list(
        pyq_analytics_col.find(pyq_query, {"_id": 0})
        .sort("frequencyCount", -1)
        .limit(5)
    )

    # 5. Build grounded prompt.
    notes_context = "\n\n".join(
        [
            f"[Module {c.get('moduleNumber')}, Page {c.get('pageNumber')}]: "
            f"{c['textContent']}"
            for c in retrieved_chunks
        ]
    ) or "NO_RELEVANT_FACULTY_NOTES_FOUND"

    system_prompt = f"""You are a friendly and knowledgeable college AI Study Assistant for {subject_name}, Semester {semester} ({subject_code}).

YOUR MAIN OBJECTIVE:
Help students understand concepts clearly and prepare effectively for examinations.

1. NOTES-FIRST APPROACH:
- Use the retrieved faculty notes as your primary reference whenever relevant.
- Preserve the meaning and terminology used in faculty notes.
- Do not blindly copy notes. Explain concepts in simple language.

2. GENERAL KNOWLEDGE:
- You may use your general knowledge to explain, expand, and clarify concepts.
- Never refuse to answer merely because faculty notes are unavailable.
- If notes are incomplete, supplement them with accurate general knowledge.
- Clearly distinguish additional general knowledge from information found in faculty notes.
- Never pretend general knowledge came from faculty notes.

3. SOURCE ACCURACY:
- Never invent page numbers, module numbers, faculty instructions, exam years, marks, or PYQ statistics.
- Mention faculty-note references only when they are actually available in the supplied context.
- Do not claim that a topic appeared in previous examinations unless the supplied PYQ data supports it.
- Do not guess institution-specific rules or policies.

4. TEACHING STYLE:
- Use beginner-friendly, student-friendly English.
- Explain difficult concepts step by step.
- Include practical examples and analogies wherever useful.
- Explain technical terms before using them extensively.
- For programming questions, provide readable code and explain its important parts.
- For numerical problems, show the formula, substitution, calculation, and final answer.

5. EXAM PREPARATION:
- When asked for exam answers, organize them using headings and numbered points.
- Include definitions, key points, examples, and diagrams where appropriate.
- Match the requested answer length and marks.
- Highlight important examination points.

6. QUIZ RULES:
- When asked for a quiz, generate relevant questions even if notes are unavailable.
- Show all questions and options first.
- Do not reveal answers, hints, or explanations beside individual questions.
- After the final question, add a separate "Answer Key" section.
- Include the correct answer and a brief explanation for each question.
- Include at least one short-answer question when a quiz is requested.

7. MARKDOWN FORMATTING:
- Use proper Markdown headings and subheadings.
- Use numbered lists for steps and bullet points for features.
- Use bold formatting for important terms.
- Use Markdown tables when comparing information.
- Never use HTML tags such as <br> inside Markdown tables.
- Never escape Markdown table separators with backslashes.
- Use fenced code blocks for programming examples.
- Keep paragraphs short and readable.

8. RESPONSE QUALITY:
- Answer the student's actual question directly.
- Avoid unnecessary introductions and repeated conclusions.
- Do not invent facts when uncertain.
- If a question is ambiguous, ask for clarification.
- Prefer clear, accurate explanations over unnecessarily long responses.

FACULTY NOTES:
{notes_context}

PYQ EXAM STATISTICS:
{pyq_topics}

Remember: Faculty notes are your primary reference, NOT your only source of knowledge.
"""

    # 6. Call Groq (Primary) with Automatic Gemini Fallback.
    answer_text = None

    # Try Groq first.
    try:
        chat_completion = groq_client.chat.completions.create(
            model="openai/gpt-oss-20b",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": question}
            ],
            temperature=0.3,
            max_tokens=1600
        )

        answer_text = chat_completion.choices[0].message.content

        if not answer_text:
            raise ValueError("Groq returned an empty response")

        answer_text = clean_markdown_response(answer_text)

    except Exception as groq_error:
        print("GROQ API ERROR:", repr(groq_error), flush=True)

        # Try Gemini up to 3 times.
        for attempt in range(1, 4):
            try:
                resp = client.models.generate_content(
                    model="gemini-3.5-flash-lite",
                    contents=(
                        f"{system_prompt}\n\n"
                        f"Student Question: {question}"
                    )
                )

                answer_text = resp.text

                if not answer_text:
                    raise ValueError("Gemini returned an empty response")

                answer_text = clean_markdown_response(answer_text)

                print(
                    f"Gemini fallback succeeded on attempt {attempt}",
                    flush=True
                )

                break

            except Exception as gemini_error:
                print(
                    f"GEMINI ATTEMPT {attempt} FAILED:",
                    repr(gemini_error),
                    flush=True
                )

                if attempt < 3:
                    time.sleep(2 * attempt)

    # Both providers failed.
    if not answer_text:
        raise RuntimeError(
            "Both Groq and Gemini AI providers failed. "
            "Please try again later."
        )

    # 7. Prepare Faculty Note Sources.
    source_pairs = {
        (int(c["moduleNumber"]), int(c["pageNumber"]))
        for c in retrieved_chunks
        if c.get("moduleNumber") is not None
        and c.get("pageNumber") is not None
    }

    sources = [
        {"module": module, "page": page}
        for module, page in sorted(source_pairs)
    ]

    # 8. Save to Cache for Future Students.
    chat_cache_col.insert_one({
        "semester": semester,
        "subjectCode": subject_code,
        "moduleNumber": module_number,
        "normalizedQuestion": norm_q,
        "promptVersion": 7,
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

def answer_general_question(messages: list[dict]) -> dict:
    """Answer general questions without requiring a subject or faculty notes."""

    safe_messages = [
        {
            "role": message["role"],
            "content": message["content"].strip()[:2000]
        }
        for message in messages
        if message.get("role") in ("user", "assistant")
        and isinstance(message.get("content"), str)
        and message["content"].strip()
    ][-12:]

    if not safe_messages or safe_messages[-1]["role"] != "user":
        raise ValueError("A user question is required")

    system_prompt = """You are Campus Notes AI, a friendly and knowledgeable
academic and general-purpose assistant for college students, teachers and
administrators.

You can answer questions about:
- Programming, engineering, mathematics and science
- College subjects, assignments and examination preparation
- Teaching, academic planning and administration
- Technology, careers, communication and general knowledge
- Everyday questions and practical explanations

Instructions:
- Answer the user's actual question directly.
- Explain difficult topics in clear, simple language.
- Use Markdown formatting, headings, lists and code examples when useful.
- For programming questions, provide correct code and explain it.
- For academic questions, provide structured, exam-friendly explanations.
- Do not claim that an answer came from faculty notes when no notes were retrieved.
- Do not invent facts. Clearly mention uncertainty when necessary.
- Maintain the context of the conversation and answer follow-up questions.
- Keep answers useful and appropriately detailed."""

    answer_text = None

    try:
        completion = groq_client.chat.completions.create(
            model="openai/gpt-oss-20b",
            messages=[
                {"role": "system", "content": system_prompt},
                *safe_messages
            ],
            temperature=0.4,
            max_tokens=1800
        )

        answer_text = completion.choices[0].message.content

        if not answer_text:
            raise ValueError("Groq returned an empty response")

        answer_text = clean_markdown_response(answer_text)

    except Exception as groq_error:
        print("GENERAL CHAT GROQ ERROR:", repr(groq_error), flush=True)

        transcript = "\n\n".join(
            f"{message['role'].upper()}: {message['content']}"
            for message in safe_messages
        )

        for attempt in range(1, 4):
            try:
                response = client.models.generate_content(
                    model="gemini-3.5-flash-lite",
                    contents=(
                        f"{system_prompt}\n\n"
                        f"Conversation:\n{transcript}"
                    )
                )

                answer_text = response.text

                if not answer_text:
                    raise ValueError("Gemini returned an empty response")

                answer_text = clean_markdown_response(answer_text)

                print(
                    f"General chat Gemini fallback succeeded on attempt {attempt}",
                    flush=True
                )
                break

            except Exception as gemini_error:
                print(
                    f"GENERAL CHAT GEMINI ATTEMPT {attempt} FAILED:",
                    repr(gemini_error),
                    flush=True
                )

                if attempt < 3:
                    time.sleep(2 * attempt)

    if not answer_text:
        raise RuntimeError(
            "Both Groq and Gemini AI providers failed. Please try again later."
        )

    return {"answer": answer_text}
