import json
import logging

from langchain_groq import ChatGroq

from config import GROQ_API_KEY, GROQ_MODEL

from metrics import (
    AGENT_EXECUTIONS,
    AGENT_DURATION,
    LLM_TOKENS,
    LLM_FAILURES,
)

logger = logging.getLogger(__name__)

llm = None

if GROQ_API_KEY and GROQ_MODEL:
    llm = ChatGroq(
        model=GROQ_MODEL,
        api_key=GROQ_API_KEY,
        temperature=0,
        max_tokens=1024,
        timeout=15,
        max_retries=0,
    )


async def report_agent(state):
    AGENT_EXECUTIONS.labels(agent="report").inc()

    with AGENT_DURATION.labels(agent="report").time():

        findings = {
            "incomeWithinLimit": state["incomeWithinLimit"],
            "academicThresholdMet": state["academicThresholdMet"],
            "documentStatus": state["documentStatus"],
            "requiredDocumentCount": state["requiredDocumentCount"],
        }

        fallback = {
            "summary": (
                "Preliminary rule checks completed using "
                "self-reported data. Supporting documents "
                "have not been verified. Human review is required."
            ),
            "summarySource": "fallback",
            "model": None,
            "inputTokens": 0,
            "outputTokens": 0,
        }

        if llm is None:
            return fallback

        try:
            response = await llm.ainvoke([
                (
                    "system",
                    """
                    You prepare scholarship review summaries.

                    Summarize only the supplied findings.
                    Treat all rule checks as preliminary.
                    Do not invent evidence.
                    Do not approve or reject applicants.
                    Clearly state that documents are unverified.
                    Mention any rule mismatch neutrally.
                    Keep the summary under 100 words.
                    """
                ),
                ("human", json.dumps(findings)),
            ])

            usage = response.usage_metadata or {}

            input_tokens = usage.get("input_tokens", 0) or 0
            output_tokens = usage.get("output_tokens", 0) or 0

            LLM_TOKENS.labels(direction="input").inc(input_tokens)
            LLM_TOKENS.labels(direction="output").inc(output_tokens)

            if not isinstance(response.content, str):
                raise ValueError("Unexpected model response")

            if not response.content.strip():
                raise ValueError("Empty model response")

            return {
                "summary": response.content.strip()[:4000],
                "summarySource": "llm",
                "model": GROQ_MODEL,
                "inputTokens": input_tokens,
                "outputTokens": output_tokens,
            }

        except Exception as error:
            LLM_FAILURES.inc()

            logger.warning(
                "Report generation failed: %s",
                type(error).__name__,
            )

            return fallback