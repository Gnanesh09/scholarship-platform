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


llm = ChatGroq(
    model=GROQ_MODEL,
    api_key=GROQ_API_KEY,
    temperature=0,
    max_tokens=1500,
    timeout=30,
    max_retries=0,
)


async def report_agent(state):

    AGENT_EXECUTIONS.labels(agent="report").inc()

    with AGENT_DURATION.labels(agent="report").time():

        findings = {
            "incomeWithinLimit": state["incomeWithinLimit"],
            "academicThresholdMet": state["academicThresholdMet"],
            "documentStatus": state["documentStatus"],
            "missingDocumentCount": len(state["missingDocuments"]),
            "unreadableDocumentCount": len(
                state["unreadableDocuments"]
            ),

            "flags": [
                flag["code"]
                for flag in state["flags"]
            ],

            "comparisons": [
                {
                    "field": item["field"],
                    "matched": item["matched"],
                }
                for item in state["comparisons"]
            ],
        }

        try:
            response = await llm.ainvoke([
                (
                    "system",
                    """
                    You assist scholarship application reviewers.

                    Write a concise evidence-based review summary.

                    Explain:
                    1. Self-reported eligibility checks.
                    2. Document completeness.
                    3. Detected discrepancies.
                    4. Items requiring human verification.

                    Rules:
                    - Use only the provided findings.
                    - Never invent evidence.
                    - Do not approve or reject applicants.
                    - Do not accuse applicants of fraud.
                    - Recognize possible document extraction errors.
                    - Do not claim documents are authentic.
                    - Keep the report under 150 words.
                    """
                ),
                ("human", json.dumps(findings)),
            ])

            usage = response.usage_metadata or {}

            input_tokens = usage.get("input_tokens", 0) or 0
            output_tokens = usage.get("output_tokens", 0) or 0

            LLM_TOKENS.labels(
                direction="input"
            ).inc(input_tokens)

            LLM_TOKENS.labels(
                direction="output"
            ).inc(output_tokens)

            if not isinstance(response.content, str):
                raise ValueError("Invalid report")

            if not response.content.strip():
                raise ValueError("Empty report")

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

            return {
                "summary": (
                    "Automated checks completed. "
                    "Review the structured findings manually."
                ),
                "summarySource": "fallback",
                "model": None,
                "inputTokens": 0,
                "outputTokens": 0,
            }