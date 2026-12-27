from metrics import AGENT_EXECUTIONS, AGENT_DURATION


def eligibility_agent(state):
    AGENT_EXECUTIONS.labels(agent="eligibility").inc()

    with AGENT_DURATION.labels(agent="eligibility").time():
        data = state["input"]

        income = int(data["annualIncomePaise"])
        max_income = int(data["maxAnnualIncomePaise"])

        academic_percentage = data["academicPercentage"]
        minimum_percentage = data["minimumAcademicPercentage"]

        return {
            "incomeWithinLimit": income <= max_income,
            "academicThresholdMet": (
                academic_percentage >= minimum_percentage
            ),
        }