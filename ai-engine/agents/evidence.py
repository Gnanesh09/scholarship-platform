from metrics import AGENT_EXECUTIONS, AGENT_DURATION


def evidence_agent(state):
    AGENT_EXECUTIONS.labels(agent="evidence").inc()

    with AGENT_DURATION.labels(agent="evidence").time():
        return {
            "documentStatus": "NOT_CHECKED",
            "requiredDocumentCount": (
                state["input"]["requiredDocumentCount"]
            ),
            "reviewRequired": True,
        }