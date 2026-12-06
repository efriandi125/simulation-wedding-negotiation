import json
import urllib.error
import urllib.request
from typing import Any, Optional

from fastapi import HTTPException

from app.core.config import settings


class PaymentGatewayClient:
    """HTTP Client untuk mengirim transaksi ke Mock Payment Gateway (/api/v1/payments)."""

    @staticmethod
    def send_payment(
        account_number: str,
        amount: int,
        bank_code: Optional[str],
        reference_id: str,
        description: str,
    ) -> tuple[int, dict[str, Any]]:
        endpoint = f"{settings.PAYMENT_GATEWAY_URL}/api/v1/payments"
        payload: dict[str, Any] = {
            "account_number": account_number,
            "amount": amount,
            "reference_id": reference_id,
            "description": description,
        }
        if bank_code:
            payload["bank_code"] = bank_code

        req_bytes = json.dumps(payload).encode("utf-8")
        request = urllib.request.Request(
            endpoint,
            data=req_bytes,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                raw_body = response.read().decode("utf-8")
                body = json.loads(raw_body) if raw_body else {}
                return response.status, body
        except urllib.error.HTTPError as exc:
            raw_err = exc.read().decode("utf-8", errors="replace")
            try:
                err_body = json.loads(raw_err) if raw_err else {}
            except json.JSONDecodeError:
                err_body = {
                    "status": "failed",
                    "code": f"HTTP_{exc.code}",
                    "message": raw_err or f"Payment gateway menolak transaksi ({exc.code})",
                }
            return exc.code, err_body
        except urllib.error.URLError as exc:
            raise HTTPException(
                status_code=503,
                detail=(
                    f"Gagal terhubung ke Mock Payment Gateway di {settings.PAYMENT_GATEWAY_URL}. "
                    f"Pastikan server payment gateway sedang aktif ({exc.reason})."
                ),
            ) from exc
