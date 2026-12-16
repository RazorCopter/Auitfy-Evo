from motor.motor_asyncio import AsyncIOMotorClient
import os

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")

client = AsyncIOMotorClient(
    MONGODB_URL,
    tz_aware=True,
    maxPoolSize=20,
    minPoolSize=2,
    serverSelectionTimeoutMS=5000,
    connectTimeoutMS=5000,
    socketTimeoutMS=30000,
)
database = client.autanalysis

# Collezioni
evaluations_collection = database.get_collection("evaluations")
evaluation_drafts_collection = database.get_collection("evaluation_drafts")
patients_collection = database.get_collection("patients")
users_collection = database.get_collection("users")
scales_collection = database.get_collection("scales")
settings_collection = database.get_collection("settings")
ai_analyses_collection = database.get_collection("ai_analyses")
ai_jobs_collection = database.get_collection("ai_jobs")
notifications_collection = database.get_collection("notifications")
audit_logs_collection = database.get_collection("audit_logs")
licenses_collection = database.get_collection("licenses")
terms_documents_collection = database.get_collection("terms_documents")
terms_acknowledgements_collection = database.get_collection("terms_acknowledgements")

# Registro unico del contratto backup. Aggiungere qui ogni nuova collection.
BACKUP_COLLECTIONS = (
    "patients", "evaluations", "evaluation_drafts", "scales", "users", "settings",
    "ai_analyses", "ai_jobs", "notifications", "audit_logs", "licenses",
    "terms_documents", "terms_acknowledgements",
)
