import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

client = MongoClient(os.getenv("MONGODB_URI"))
db = client[os.getenv("DB_NAME", "academic_portal")]

# Collections managed by the AI service
note_chunks_col = db["notechunks"]       # Stores text chunks + 768-dim embeddings
pyq_analytics_col = db["pyqanalytics"]   # Stores extracted PYQ topics & frequency
chat_cache_col = db["chatcache"]         # Caches answers to save API quota during exams
