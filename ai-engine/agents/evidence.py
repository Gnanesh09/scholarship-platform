from metrics import AGENT_EXECUTIONS, AGENT_DURATION


def evidence_agent(state):

    AGENT_EXECUTIONS.labels(agent="evidence").inc()

    with AGENT_DURATION.labels(agent="evidence").time():

        data = state["input"]

        required = set(data["requiredDocuments"])

        documents = {
            doc["documentType"]: doc
            for doc in data["documents"]
        }

        missing = []
        unreadable = []
        available = []

        for document_type in sorted(required):

            document = documents.get(document_type)

            if not document:
                missing.append(document_type)
                continue

            pages = document["pages"]

            if not pages or any(
                page["status"] != "EXTRACTED"
                or not page["evidence"]
                or not page["evidence"]["readable"]
                for page in pages
            ):
                unreadable.append(document_type)
                continue

            available.append(document_type)

        if not required:
            status = "NOT_CHECKED"
        elif missing or unreadable:
            status = "INCOMPLETE"
        else:
            status = "COMPLETE"

        return {
            "documentStatus": status,
            "requiredDocumentCount": len(required),
            "missingDocuments": missing,
            "unreadableDocuments": unreadable,
            "availableDocuments": available,
            "reviewRequired": True,
        }