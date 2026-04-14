import os
from fastapi import APIRouter
from pymongo import MongoClient

router = APIRouter()


def get_mongo_client():
    uri = os.environ.get("MONGODB_URI", "")
    return MongoClient(uri)


@router.get("/analyze")
def analyze():
    """
    Read from MongoDB cleaned_data collection and return a simple summary.
    Used in the Oracle → Backend → MongoDB → AI demo pipeline.
    """
    print("[AI] Reading from MongoDB cleaned_data collection...")

    try:
        client = get_mongo_client()
        db = client.get_default_database()
        collection = db["cleaned_data"]

        total_batches = collection.count_documents({})
        latest_batch = collection.find_one(sort=[("importedAt", -1)])

        total_records = 0
        field_names = []

        if latest_batch:
            total_records = latest_batch.get("recordCount", 0)
            records = latest_batch.get("records", [])
            if records and isinstance(records, list) and len(records) > 0:
                field_names = list(records[0].keys()) if isinstance(records[0], dict) else []

        print(f"[AI] Analysis complete — {total_batches} batch(es), {total_records} records in latest batch.")

        client.close()

        return {
            "status": "ok",
            "total_batches": total_batches,
            "latest_batch": {
                "batch_id": latest_batch.get("batchId") if latest_batch else None,
                "imported_at": latest_batch.get("importedAt").isoformat() if latest_batch and latest_batch.get("importedAt") else None,
                "record_count": total_records,
                "fields": field_names,
                "source": latest_batch.get("source") if latest_batch else None,
            },
            "summary": f"{total_records} cleaned records available across {total_batches} import batch(es).",
        }

    except Exception as e:
        print(f"[AI] Analysis error: {e}")
        return {"status": "error", "message": str(e)}
