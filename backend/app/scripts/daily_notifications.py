"""Daily cron job script for sending automated notifications.

This script should be run daily (e.g., via cron) to:
1. Send birthday notifications
2. Check for any other daily notification triggers

Usage:
    python scripts/daily_notifications.py

Cron example (run at 6 AM daily):
    0 6 * * * cd /path/to/backend && python scripts/daily_notifications.py
"""

import sys
import os
import logging
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.database import SessionLocal
from app.services.automated_notifications import send_birthday_notifications

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("hibacu.cron")

def main():
    logger.info("Starting daily notification job...")
    start_time = datetime.utcnow()
    
    db = SessionLocal()
    try:
        logger.info("Sending birthday notifications...")
        result = send_birthday_notifications(db)
        
        logger.info(f"Birthday notifications: {result['birthdays_found']} birthdays found")
        for detail in result.get("details", []):
            logger.info(
                f"  - {detail['user_name']} (church {detail['church_id']}): "
                f"{detail['notifications_sent']} notifications sent"
            )
        
        elapsed = (datetime.utcnow() - start_time).total_seconds()
        logger.info(f"Daily notification job completed in {elapsed:.2f} seconds")
        
        return 0
        
    except Exception as e:
        logger.error(f"Daily notification job failed: {e}", exc_info=True)
        return 1
    finally:
        db.close()

if __name__ == "__main__":
    sys.exit(main())
