import asyncio
import secrets
from time import perf_counter

from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.responses import Response

from prometheus_client import generate_latest, CONTENT_TYPE_LATEST

from config import AI_ENGINE_SECRET
from schemas import VerificationInput
from workflows.verification import verification_graph
from fastapi import Request
from concurrent.futures import ProcessPoolExecutor

from agents.document import document_agent
from tools.document_converter import convert_document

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

document_pool = ProcessPoolExecutor(max_workers=1)
document_slots = asyncio.Semaphore(1)


@app.post(
    "/internal/v1/documents/extract",
    dependencies=[Depends(require_internal_token)],
)
async def extract_document(request: Request):

    if document_slots.locked():
        raise HTTPException(
            status_code=503,
            detail="Document processor busy",
        )

    async with document_slots:

        started_at = perf_counter()

        mime_type = request.headers.get(
            "content-type",
            "",
        ).split(";")[0]

        if mime_type not in (
            "application/pdf",
            "image/jpeg",
            "image/png",
        ):
            raise HTTPException(
                status_code=415,
                detail="Unsupported document format",
            )

        content = bytearray()

        async for chunk in request.stream():

            if len(content) + len(chunk) > 10 * 1024 * 1024:
                raise HTTPException(
                    status_code=413,
                    detail="Maximum file size is 10 MB",
                )

            content.extend(chunk)

        try:
            loop = asyncio.get_running_loop()

            images = await asyncio.wait_for(
                loop.run_in_executor(
                    document_pool,
                    convert_document,
                    bytes(content),
                    mime_type,
                ),
                timeout=30,
            )

        except asyncio.TimeoutError:
            raise HTTPException(
                status_code=504,
                detail="Document conversion timed out",
            )

        except Exception:
            raise HTTPException(
                status_code=422,
                detail="Cannot process document",
            )

        try:
            result = await asyncio.wait_for(
                document_agent(images),
                timeout=160,
            )

        except asyncio.TimeoutError:
            raise HTTPException(
                status_code=504,
                detail="AI extraction timed out",
            )

        result["durationMs"] = round(
            (perf_counter() - started_at) * 1000
        )

        if all(
            page["status"] == "FAILED"
            for page in result["pages"]
        ):
            raise HTTPException(
                status_code=502,
                detail="Vision extraction failed",
            )

        return result

        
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