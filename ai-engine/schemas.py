from pydantic import BaseModel, Field, ConfigDict


class ExtractedEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")

    documentType: str | None = None

    annualIncomeINR: int | None = Field(
        default=None,
        ge=0,
    )

    academicPercentage: float | None = Field(
        default=None,
        ge=0,
        le=100,
    )

    readable: bool


class DocumentPage(BaseModel):
    page: int = Field(ge=1)
    status: str
    evidence: ExtractedEvidence | None = None


class VerificationDocument(BaseModel):
    documentType: str
    pages: list[DocumentPage] = Field(
        default_factory=list,
        max_length=5,
    )


class VerificationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    annualIncomePaise: str = Field(
        pattern=r"^(0|[1-9][0-9]{0,17})$"
    )

    academicPercentage: float = Field(ge=0, le=100)

    maxAnnualIncomePaise: str = Field(
        pattern=r"^(0|[1-9][0-9]{0,17})$"
    )

    minimumAcademicPercentage: float = Field(
        ge=0,
        le=100,
    )

    requiredDocumentCount: int = Field(ge=0, le=20)

    requiredDocuments: list[str] = Field(
        default_factory=list,
        max_length=20,
    )

    documents: list[VerificationDocument] = Field(
        default_factory=list,
        max_length=20,
    )