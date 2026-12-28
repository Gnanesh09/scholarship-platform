from typing import TypedDict

from langgraph.graph import StateGraph, START, END

from agents.eligibility import eligibility_agent
from agents.evidence import evidence_agent
from agents.comparison import comparison_agent
from agents.report import report_agent


class VerificationState(TypedDict, total=False):

    input: dict

    incomeWithinLimit: bool
    academicThresholdMet: bool

    documentStatus: str
    requiredDocumentCount: int

    missingDocuments: list[str]
    unreadableDocuments: list[str]
    availableDocuments: list[str]

    comparisons: list[dict]
    flags: list[dict]
    flagCount: int

    reviewRequired: bool

    summary: str
    summarySource: str
    model: str | None

    inputTokens: int
    outputTokens: int


builder = StateGraph(VerificationState)

builder.add_node("eligibility", eligibility_agent)
builder.add_node("evidence", evidence_agent)
builder.add_node("comparison", comparison_agent)
builder.add_node("report", report_agent)

builder.add_edge(START, "eligibility")
builder.add_edge("eligibility", "evidence")
builder.add_edge("evidence", "comparison")
builder.add_edge("comparison", "report")
builder.add_edge("report", END)

verification_graph = builder.compile()