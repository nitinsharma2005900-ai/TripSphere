import math
from decimal import Decimal
from typing import List, Dict
from app.models.schemas import (
    SearchRecommendationRequest, RankedPropertyItem, DestinationMetric, PropertyItem
)
from app.services.pricing_engine import quantize

class RecommendationEngine:
    """
    TripSphere Multi-Factor Ranking Engine:
    
    Score Formulation:
    - Quality Score (35%): Log-scaled review count * star/guest rating.
    - Value Score (30%): Inverse price relative to category median.
    - Availability & Capacity (20%): Inventory ratio & penalty for low availability.
    - Category & Amenity Alignment (15%): Match against luxury criteria.
    """

    @classmethod
    def rank_properties(cls, req: SearchRecommendationRequest) -> List[RankedPropertyItem]:
        results: List[RankedPropertyItem] = []

        # Filter by criteria
        dest_filter = req.destination.lower().strip() if req.destination else None

        for p in req.properties:
            # Destination check
            if dest_filter:
                match_city = dest_filter in p.city.lower()
                match_country = dest_filter in p.country.lower()
                match_title = dest_filter in p.title.lower()
                if not (match_city or match_country or match_title):
                    continue

            # Price filters
            if req.min_price is not None and p.base_price_per_night < req.min_price:
                continue
            if req.max_price is not None and p.base_price_per_night > req.max_price:
                continue

            # Category filter
            if req.categories and p.category not in req.categories:
                continue

            # Rating filter
            if req.min_rating is not None and p.guest_review_score < req.min_rating:
                continue

            # Factor calculations
            # 1. Quality Factor: review score (0-10) scaled by log(reviews + 1)
            review_weight = min(1.0, math.log10(max(1, p.review_count) + 1) / 3.0)
            quality_factor = (p.guest_review_score / 10.0) * 0.7 + (p.star_rating / 5.0) * 0.3
            quality_score = quality_factor * review_weight

            # 2. Value Factor: reasonable luxury price benchmark ($350)
            price_float = float(p.base_price_per_night)
            value_score = max(0.1, min(1.0, 350.0 / (price_float + 1.0)))

            # 3. Availability Factor
            avail_factor = 1.0 if p.available_rooms > 3 else (0.5 if p.available_rooms > 0 else 0.0)

            # 4. Luxury Amenity Factor
            luxury_keys = {"infinity pool", "spa & wellness", "private beach", "butler service", "fine dining", "helipad"}
            matched_amenities = sum(1 for a in p.amenities if a.lower() in luxury_keys)
            amenity_score = min(1.0, matched_amenities / 4.0)

            # Combined Score
            final_score = (
                0.35 * quality_score +
                0.30 * value_score +
                0.20 * avail_factor +
                0.15 * amenity_score
            )

            results.append(RankedPropertyItem(
                property=p,
                ranking_score=round(final_score, 4),
                match_factors={
                    "quality": round(quality_score, 3),
                    "value": round(value_score, 3),
                    "availability": round(avail_factor, 3),
                    "amenities": round(amenity_score, 3)
                },
                estimated_nightly_price=quantize(p.base_price_per_night),
                is_available=p.available_rooms > 0
            ))

        # Sorting
        if req.sort_by == "price_asc":
            results.sort(key=lambda x: x.property.base_price_per_night)
        elif req.sort_by == "price_desc":
            results.sort(key=lambda x: x.property.base_price_per_night, reverse=True)
        elif req.sort_by == "rating":
            results.sort(key=lambda x: x.property.guest_review_score, reverse=True)
        else:
            # Default: recommended by ranking score
            results.sort(key=lambda x: x.ranking_score, reverse=True)

        return results

    @classmethod
    def get_destination_analytics(cls) -> List[DestinationMetric]:
        return [
            DestinationMetric(
                city="Kyoto",
                country="Japan",
                average_daily_rate=Decimal("485.00"),
                total_properties=24,
                demand_index=94.5,
                popularity_score=9.8,
                best_season="Spring & Autumn (Cherry Blossoms / Maple)"
            ),
            DestinationMetric(
                city="Santorini",
                country="Greece",
                average_daily_rate=Decimal("620.00"),
                total_properties=19,
                demand_index=92.1,
                popularity_score=9.6,
                best_season="May – October"
            ),
            DestinationMetric(
                city="Amalfi Coast",
                country="Italy",
                average_daily_rate=Decimal("750.00"),
                total_properties=16,
                demand_index=89.4,
                popularity_score=9.5,
                best_season="June – September"
            ),
            DestinationMetric(
                city="Bali",
                country="Indonesia",
                average_daily_rate=Decimal("340.00"),
                total_properties=42,
                demand_index=96.0,
                popularity_score=9.7,
                best_season="April – October"
            ),
            DestinationMetric(
                city="Zermatt",
                country="Switzerland",
                average_daily_rate=Decimal("890.00"),
                total_properties=14,
                demand_index=91.8,
                popularity_score=9.4,
                best_season="December – April (Ski season)"
            ),
            DestinationMetric(
                city="Bora Bora",
                country="French Polynesia",
                average_daily_rate=Decimal("1250.00"),
                total_properties=8,
                demand_index=88.0,
                popularity_score=9.9,
                best_season="May – October"
            )
        ]
