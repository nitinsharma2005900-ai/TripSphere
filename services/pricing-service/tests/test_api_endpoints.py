from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "UP"
    assert data["service"] == "pricing-service"

def test_pricing_calculate_api():
    payload = {
        "base_price_per_night": "350.00",
        "check_in_date": "2026-06-15",
        "check_out_date": "2026-06-18",
        "rooms_count": 1,
        "guests_count": 2,
        "rate_plan_type": "STANDARD_FLEXIBLE",
        "rate_plan_discount_percent": "5.0",
        "promo_code": "LUXURY15",
        "tax_rate_percent": "12.0",
        "service_fee_percent": "5.0",
        "cleaning_fee": "60.00",
        "currency": "USD"
    }
    response = client.post("/api/v1/pricing/calculate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["nights_count"] == 3
    assert float(data["total_amount"]) > 0
    assert "nightly_breakdown" in data
    assert len(data["nightly_breakdown"]) == 3

def test_pricing_benchmark_api():
    response = client.get("/api/v1/pricing/benchmark?iterations=50")
    assert response.status_code == 200
    data = response.json()
    assert data["iterations"] == 50
    assert data["ops_per_second"] > 0
    assert data["precision_verified"] is True

def test_recommendations_destinations_api():
    response = client.get("/api/v1/recommendations/destinations")
    assert response.status_code == 200
    destinations = response.json()
    assert len(destinations) >= 5
    assert any(d["city"] == "Kyoto" for d in destinations)

def test_recommendations_benchmark_api():
    response = client.get("/api/v1/recommendations/benchmark?iterations=20")
    assert response.status_code == 200
    data = response.json()
    assert data["iterations"] == 20
    assert data["ops_per_second"] > 0
