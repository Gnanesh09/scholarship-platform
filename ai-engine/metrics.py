from prometheus_client import Counter, Histogram


AGENT_EXECUTIONS = Counter(
    "scholarship_agent_executions_total",
    "Number of workflow node executions",
    ["agent"],
)

AGENT_DURATION = Histogram(
    "scholarship_agent_duration_seconds",
    "Workflow node execution duration",
    ["agent"],
)

LLM_TOKENS = Counter(
    "scholarship_llm_tokens_total",
    "Reported LLM token consumption",
    ["direction"],
)

LLM_FAILURES = Counter(
    "scholarship_llm_failures_total",
    "Number of failed LLM requests",
)