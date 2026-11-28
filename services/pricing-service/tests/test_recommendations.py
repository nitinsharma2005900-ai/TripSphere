from decimal import Decimal
from app.models.schemas import SearchRecommendationRequest, PropertyItem
from app.services.recommendation_engine import RecommendationEngine

def test_recommendation_ranking():
    props = [
        PropertyItem(
            id="p1",
            title="Kyoto Zen Retreat",
            city="Kyoto",
            country="Japan",
            latitude=35.0116,
            longitude=135.7681,
            star_rating=5.0,
            guest_review_score=9.8,
            review_count=350,
            base_price_per_night=Decimal("450.00"),
            category="LUXURY_RESORT",
            amenities=["spa & wellness", "fine dining", "infinity pool"],
            available_rooms=5
        ),
        PropertyItem(
            id="p2",
            title="Tokyo Budget Inn",
            city="Tokyo",
            country="Japan",
            latitude=35.6762,
            longitude=139.6503,
            star_rating=3.0,
            guest_review_score=7.2,
            review_count=20,
            base_price_per_night=Decimal("80.00"),
            category="HOTEL",
            amenities=["wifi"],
            available_rooms=10
        ),
        PropertyItem(
            id="p3",
            title="Kyoto Maple Villa",
            city="Kyoto",
            country="Japan",
            latitude=35.0150,
            longitude=135.7600,
            star_rating=4.5,
            guest_review_score=9.1,
            review_count=180,
            base_price_per_night=Decimal("320.00"),
            category="LUXURY_RESORT",
            amenities=["spa & wellness", "fine dining"],
            available_rooms=2
        )
    ]

    req = SearchRecommendationRequest(
        destination="Kyoto",
        properties=props,
        sort_by="recommended"
    )

    ranked = RecommendationEngine.rank_properties(req)
    # Only Kyoto properties should be matched
    assert len(ranked) == 2
    assert all("Kyoto" in r.property.city for r in ranked)
    # First property should be higher scored due to 5 star + 9.8 review score + luxury amenities
    assert ranked[0].property.id == "p1"
    assert ranked[0].ranking_score > ranked[1].ranking_score

def test_destination_analytics():
    destinations = RecommendationEngine.get_destination_analytics()
    assert len(destinations) >= 5
    cities = [d.city for d in destinations]
    assert "Kyoto" in cities
    assert "Santorini" in cities
    assert "Amalfi Coast" in cities
    assert all(d.average_daily_rate > Decimal("0.00") for d in destinations)
