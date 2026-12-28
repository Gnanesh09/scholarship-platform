from decimal import Decimal

from metrics import AGENT_EXECUTIONS, AGENT_DURATION


def comparison_agent(state):

    AGENT_EXECUTIONS.labels(agent="comparison").inc()

    with AGENT_DURATION.labels(agent="comparison").time():

        data = state["input"]

        declared_income = int(data["annualIncomePaise"])

        declared_marks = Decimal(
            str(data["academicPercentage"])
        )

        max_income = int(data["maxAnnualIncomePaise"])

        minimum_marks = Decimal(
            str(data["minimumAcademicPercentage"])
        )

        comparisons = []
        flags = []

        for document in data["documents"]:

            document_type = document["documentType"]

            if document_type not in data["requiredDocuments"]:
                continue

            if document_type not in (
                "income_certificate",
                "marks_card",
            ):
                continue

            found_value = False

            for page in document["pages"]:

                evidence = page.get("evidence")

                if (
                    page["status"] != "EXTRACTED"
                    or not evidence
                    or not evidence["readable"]
                ):
                    continue

                extracted_type = evidence.get("documentType")

                normalized_type = (
                    extracted_type or ""
                ).strip().lower().replace(" ", "_")

                if normalized_type != document_type:

                    flags.append({
                        "code": "DOCUMENT_TYPE_UNCONFIRMED",
                        "documentType": document_type,
                        "page": page["page"],
                    })

                    continue

                if document_type == "income_certificate":

                    income = evidence.get("annualIncomeINR")

                    if income is None:
                        continue

                    found_value = True

                    # Convert rupees into paise.
                    extracted_income = income * 100

                    matched = declared_income == extracted_income

                    comparisons.append({
                        "field": "annualIncomePaise",
                        "declared": str(declared_income),
                        "extracted": str(extracted_income),
                        "matched": matched,
                        "documentType": document_type,
                        "page": page["page"],
                    })

                    if not matched:
                        flags.append({
                            "code": "INCOME_MISMATCH",
                            "documentType": document_type,
                            "page": page["page"],
                        })

                    if extracted_income > max_income:
                        flags.append({
                            "code": "INCOME_ABOVE_THRESHOLD",
                            "documentType": document_type,
                            "page": page["page"],
                        })

                elif document_type == "marks_card":

                    marks = evidence.get("academicPercentage")

                    if marks is None:
                        continue

                    found_value = True

                    extracted_marks = Decimal(str(marks))

                    matched = declared_marks == extracted_marks

                    comparisons.append({
                        "field": "academicPercentage",
                        "declared": str(declared_marks),
                        "extracted": str(extracted_marks),
                        "matched": matched,
                        "documentType": document_type,
                        "page": page["page"],
                    })

                    if not matched:
                        flags.append({
                            "code": "ACADEMIC_MARKS_MISMATCH",
                            "documentType": document_type,
                            "page": page["page"],
                        })

                    if extracted_marks < minimum_marks:
                        flags.append({
                            "code": "MARKS_BELOW_THRESHOLD",
                            "documentType": document_type,
                            "page": page["page"],
                        })

            if not found_value:
                flags.append({
                    "code": "EVIDENCE_VALUE_UNAVAILABLE",
                    "documentType": document_type,
                    "page": None,
                })

        return {
            "comparisons": comparisons,
            "flags": flags,
            "flagCount": len(flags),
        }