"""
Pydantic data models for PRISM-SC API request/response contracts.
"""
from pydantic import BaseModel, Field
from typing import Optional


class BystanderCallInput(BaseModel):
    call_id: Optional[str] = None
    x_km: float = Field(..., ge=0.0, le=20.0, description="X coordinate on 20km grid")
    y_km: float = Field(..., ge=0.0, le=20.0, description="Y coordinate on 20km grid")
    age_years: float = Field(..., ge=0.0, le=100.0)
    breathing_score: float = Field(..., ge=0.0, le=10.0)
    consciousness_score: float = Field(..., ge=0.0, le=10.0)
    trauma_score: float = Field(..., ge=0.0, le=10.0)
    chief_complaint_tag: str = "GENERAL"


class PresetScenarioRequest(BaseModel):
    scenario: str  # "highway_pileup" | "industrial_leak" | "monsoon_surge" | "clear"


class PipelineRunRequest(BaseModel):
    pop_size: int = Field(default=80, ge=20, le=200)
    generations: int = Field(default=60, ge=10, le=200)
    mutation_rate: float = Field(default=0.15, ge=0.01, le=0.50)
    crossover_rate: float = Field(default=0.85, ge=0.50, le=0.95)
    traffic_multiplier: float = Field(default=1.0, ge=1.0, le=3.0)

