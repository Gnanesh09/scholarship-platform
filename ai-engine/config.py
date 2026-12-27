import os
from dotenv import load_dotenv

load_dotenv()

AI_ENGINE_SECRET = os.environ["AI_ENGINE_SECRET"]

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "")