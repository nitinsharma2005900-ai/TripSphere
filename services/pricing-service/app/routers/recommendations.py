from fastapi import APIRouter, HTTPException, Query
import time
from typing import List
from app.models.schemas import (
    SearchRecommendationRequest, RankedPropertyItem, DestinationMetric
)
from app.services.recommendation_engine import RecommendationEngine

router = APIRouter(prefix="/recommendations", tags=["Search & Recommendation"])

@router.post("/search", response_model=List[RankedPropertyItem])
def search_and_rank_properties(request: SearchRecommendationRequest):
    try:
        return RecommendationEngine.rank_properties(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Service temporarily unavailable")

@router.get("/destinations", response_model=List[DestinationMetric])
def get_destinations():
    try:
        return RecommendationEngine.get_destination_analytics()
    except Exception as e:
        raise HTTPException(status_code=500, detail="Service temporarily unavailable")

@router.get("/benchmark")
def ranking_benchmark(iterations: int = Query(default=500, ge=10, le=5000)):
    """
    Assessment 06 benchmark: evaluates multi-factor property ranking latency.
    """
    from decimal import Decimal
    from app.models.schemas import PropertyItem

    sample_properties = [
        PropertyItem(
            id=f"prop-{i}",
            title=f"Luxury Villa {i}",
            city="Kyoto" if i % 2 == 0 else "Santorini",
            country="Japan" if i % 2 == 0 else "Greece",
            latitude=35.0116,
            longitude=135.7681,
            star_rating=4.5 + (i % 5) * 0.1,
            guest_review_score=9.0 + (i % 10) * 0.08,
            review_count=120 + i * 5,
            base_price_per_night=Decimal(str(300 + (i % 10) * 40)),
            category="LUXURY_RESORT",
            amenities=["infinity pool", "spa & wellness", "fine dining"],
            available_rooms=3 + (i % 4)
        )
        for i in range(50)
    ]

    req = SearchRecommendationRequest(
        destination="Kyoto",
        properties=sample_properties,
        sort_by="recommended"
    )

    start = time.perf_counter()
    ranked = None
    for _ in range(iterations):
        ranked = RecommendationEngine.rank_properties(req)
    duration = time.perf_counter() - start

    avg_ms = (duration / iterations) * 1000.0

    return {
        "benchmark_name": "Multi-Factor Recommendation & Ranking Engine",
        "iterations": iterations,
        "candidate_properties_count": len(sample_properties),
        "total_time_seconds": round(duration, 4),
        "average_latency_ms": round(avg_ms, 4),
        "ops_per_second": round(iterations / duration, 1),
        "matched_results_count": len(ranked) if ranked else 0,
        "top_property_score": ranked[0].ranking_score if ranked else None
    }
