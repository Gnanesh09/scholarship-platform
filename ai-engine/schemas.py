from pydantic import BaseModel, Field, ConfigDict


class VerificationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    annualIncomePaise: str = Field(
        pattern=r"^(0|[1-9][0-9]{0,17})$"
    )

    academicPercentage: float = Field(ge=0, le=100)

    maxAnnualIncomePaise: str = Field(
        pattern=r"^(0|[1-9][0-9]{0,17})$"
    )

    minimumAcademicPercentage: float = Field(ge=0, le=100)

    requiredDocumentCount: int = Field(ge=0, le=20)