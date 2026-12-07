import logging
import re
from abc import ABC, abstractmethod
import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


def normalize_phone(raw_phone: str) -> str:
    """Normalize Indian/international mobile numbers consistently to +91XXXXXXXXXX when 10 digits."""
    digits = re.sub(r"\D+", "", (raw_phone or "").strip())
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) == 10 and digits[0] in "6789":
        return f"+91{digits}"
    if 10 <= len(digits) <= 15:
        return f"+{digits}"
    raise ValueError("Please enter a valid 10-digit mobile number.")


class SMSProvider(ABC):
    @abstractmethod
    def send_otp(self, phone: str, otp: str) -> dict:
        """Send an OTP SMS and return delivery metadata."""

    @abstractmethod
    def send_message(self, phone: str, message: str) -> dict:
        """Send a transactional SMS/WhatsApp text message and return delivery metadata."""


class ConsoleSMSProvider(SMSProvider):
    """Zero-cost local/dev provider that logs OTPs and messages to stdout instead of calling a paid gateway."""

    last_sent: dict[str, str] = {}
    last_messages: dict[str, str] = {}

    def send_otp(self, phone: str, otp: str) -> dict:
        self.last_sent[phone] = otp
        msg = f"[AgriPrice SMS:Console] OTP for {phone} is {otp} (valid for {settings.OTP_EXPIRY_MINUTES} minutes)"
        print(msg, flush=True)
        logger.info(msg)
        return {"provider": "console", "delivered": True}

    def send_message(self, phone: str, message: str) -> dict:
        self.last_messages[phone] = message
        log_line = f"[AgriPrice SMS/WhatsApp:Console] To {phone}: {message}"
        print(log_line, flush=True)
        logger.info(log_line)
        return {"provider": "console", "delivered": True, "message": message}


class Fast2SMSProvider(SMSProvider):
    """Fast2SMS OTP API adapter (requires FAST2SMS_API_KEY)."""

    def send_otp(self, phone: str, otp: str) -> dict:
        if not settings.FAST2SMS_API_KEY:
            raise RuntimeError("FAST2SMS_API_KEY is not configured.")
        number = phone[-10:]
        resp = httpx.post(
            "https://www.fast2sms.com/dev/bulkV2",
            headers={"authorization": settings.FAST2SMS_API_KEY},
            json={
                "route": "otp",
                "variables_values": otp,
                "numbers": number,
            },
            timeout=10.0,
        )
        logger.info("[AgriPrice SMS:Fast2SMS OTP] status=%s body=%s", resp.status_code, resp.text[:500])
        if resp.status_code >= 400:
            logger.error("[AgriPrice SMS:Fast2SMS OTP FAILED] status=%s body=%s", resp.status_code, resp.text[:500])
        resp.raise_for_status()
        return {"provider": "fast2sms", "delivered": True, "response": resp.text[:300]}

    def send_message(self, phone: str, message: str) -> dict:
        if not settings.FAST2SMS_API_KEY:
            raise RuntimeError("FAST2SMS_API_KEY is not configured.")
        number = phone[-10:]
        resp = httpx.post(
            "https://www.fast2sms.com/dev/bulkV2",
            headers={"authorization": settings.FAST2SMS_API_KEY},
            json={"route": "q", "message": message, "numbers": number},
            timeout=10.0,
        )
        logger.info("[AgriPrice SMS:Fast2SMS Msg] status=%s body=%s", resp.status_code, resp.text[:500])
        if resp.status_code >= 400:
            logger.error("[AgriPrice SMS:Fast2SMS Msg FAILED] status=%s body=%s", resp.status_code, resp.text[:500])
        resp.raise_for_status()
        return {"provider": "fast2sms", "delivered": True, "response": resp.text[:300]}


class MSG91Provider(SMSProvider):
    """MSG91 OTP API adapter (requires MSG91_AUTH_KEY & MSG91_TEMPLATE_ID)."""

    def send_otp(self, phone: str, otp: str) -> dict:
        if not settings.MSG91_AUTH_KEY:
            raise RuntimeError("MSG91_AUTH_KEY is not configured.")
        payload = {
            "mobile": phone.lstrip("+"),
            "otp": otp,
        }
        if settings.MSG91_TEMPLATE_ID:
            payload["template_id"] = settings.MSG91_TEMPLATE_ID
        resp = httpx.post(
            "https://control.msg91.com/api/v5/otp",
            headers={"authkey": settings.MSG91_AUTH_KEY},
            json=payload,
            timeout=10.0,
        )
        logger.info("[AgriPrice SMS:MSG91 OTP] status=%s body=%s", resp.status_code, resp.text[:500])
        if resp.status_code >= 400:
            logger.error("[AgriPrice SMS:MSG91 OTP FAILED] status=%s body=%s", resp.status_code, resp.text[:500])
        resp.raise_for_status()
        return {"provider": "msg91", "delivered": True, "response": resp.text[:300]}

    def send_message(self, phone: str, message: str) -> dict:
        if not settings.MSG91_AUTH_KEY:
            raise RuntimeError("MSG91_AUTH_KEY is not configured.")
        resp = httpx.post(
            "https://control.msg91.com/api/v5/flow/",
            headers={"authkey": settings.MSG91_AUTH_KEY, "Content-Type": "application/json"},
            json={
                "template_id": settings.MSG91_TEMPLATE_ID or "",
                "recipients": [{"mobiles": phone.lstrip("+"), "message": message}],
            },
            timeout=10.0,
        )
        logger.info("[AgriPrice SMS:MSG91 Msg] To %s status=%s body=%s", phone, resp.status_code, resp.text[:500])
        if resp.status_code >= 400:
            logger.error("[AgriPrice SMS:MSG91 Msg FAILED] status=%s body=%s", resp.status_code, resp.text[:500])
        return {"provider": "msg91", "delivered": resp.status_code < 400, "response": resp.text[:300]}


def get_sms_provider() -> SMSProvider:
    provider_name = (settings.SMS_PROVIDER or "console").strip().lower()
    if provider_name == "fast2sms":
        return Fast2SMSProvider()
    if provider_name == "msg91":
        return MSG91Provider()
    return ConsoleSMSProvider()
