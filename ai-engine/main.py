import asyncio
import secrets
from time import perf_counter

from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.responses import Response

from prometheus_client import generate_latest, CONTENT_TYPE_LATEST

from config import AI_ENGINE_SECRET
from schemas import VerificationInput
from workflows.verification import verification_graph


app = FastAPI(
    title="Scholarship AI Engine",
    version="1.0.0",
)


def require_internal_token(
    x_internal_token: str | None = Header(default=None),
):
    if not x_internal_token or not secrets.compare_digest(
        x_internal_token.encode(),
        AI_ENGINE_SECRET.encode(),
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized internal request",
        )


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "scholarship-ai-engine",
        "status": "healthy",
    }


@app.get("/metrics")
def metrics():
    return Response(
        content=generate_latest(),
        headers={"Content-Type": CONTENT_TYPE_LATEST},
    )


@app.post(
    "/internal/v1/verification/preview",
    dependencies=[Depends(require_internal_token)],
)
async def verification_preview(payload: VerificationInput):

    started_at = perf_counter()

    try:
        result = await asyncio.wait_for(
            verification_graph.ainvoke({
                "input": payload.model_dump()
            }),
            timeout=25,
        )

    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="Verification workflow timed out",
        )

    result.pop("input", None)

    return {
        **result,
        "durationMs": round(
            (perf_counter() - started_at) * 1000
        ),
    }