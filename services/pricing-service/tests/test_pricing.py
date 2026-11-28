from decimal import Decimal
from datetime import date, datetime, timedelta
import pytest
from app.models.schemas import PricingRequest, CancellationFeeRequest
from app.services.pricing_engine import PricingEngine, quantize

def test_decimal_quantization():
    assert quantize(Decimal("100.255")) == Decimal("100.26")
    assert quantize(Decimal("100.254")) == Decimal("100.25")

def test_pricing_calculation_standard_season():
    # 3 nights in November (low season, multiplier 1.0, non-weekend Mon-Thu)
    req = PricingRequest(
        base_price_per_night=Decimal("200.00"),
        check_in_date=date(2026, 11, 2), # Monday
        check_out_date=date(2026, 11, 5), # Thursday (3 nights)
        rooms_count=1,
        guests_count=2,
        rate_plan_type="STANDARD_FLEXIBLE",
        rate_plan_discount_percent=Decimal("0.0"),
        tax_rate_percent=Decimal("10.0"),
        service_fee_percent=Decimal("5.0"),
        cleaning_fee=Decimal("50.00"),
        currency="USD"
    )

    res = PricingEngine.calculate_pricing(req)
    assert res.nights_count == 3
    assert res.rooms_count == 1
    # 3 nights * $200 = $600
    assert res.room_subtotal == Decimal("600.00")
    assert res.tax_amount == Decimal("60.00") # 10%
    assert res.service_fee == Decimal("30.00") # 5%
    assert res.cleaning_fee == Decimal("50.00")
    # Total = 600 + 60 + 30 + 50 = $740.00
    assert res.total_amount == Decimal("740.00")

def test_pricing_weekend_and_promo_discount():
    # Friday to Sunday (2 nights weekend) in July (summer peak 1.40)
    # Weekend Friday + Saturday = base * 1.40 * 1.15 = base * 1.61
    req = PricingRequest(
        base_price_per_night=Decimal("100.00"),
        check_in_date=date(2026, 7, 10), # Friday
        check_out_date=date(2026, 7, 12), # Sunday (2 nights)
        rooms_count=2,
        guests_count=4,
        rate_plan_type="NON_REFUNDABLE",
        rate_plan_discount_percent=Decimal("10.0"),
        promo_code="LUXURY15",
        tax_rate_percent=Decimal("12.0"),
        service_fee_percent=Decimal("5.0"),
        currency="USD"
    )

    res = PricingEngine.calculate_pricing(req)
    assert res.nights_count == 2
    assert res.rooms_count == 2
    assert res.rate_plan_discount > Decimal("0.00")
    assert res.promo_discount > Decimal("0.00")
    assert res.total_discount == res.rate_plan_discount + res.promo_discount
    assert res.total_amount > Decimal("0.00")

def test_invalid_dates_validation():
    with pytest.raises(ValueError):
        PricingRequest(
            base_price_per_night=Decimal("150.00"),
            check_in_date=date(2026, 8, 10),
            check_out_date=date(2026, 8, 10), # same date
        )

    with pytest.raises(ValueError):
        PricingRequest(
            base_price_per_night=Decimal("150.00"),
            check_in_date=date(2026, 8, 15),
            check_out_date=date(2026, 8, 10), # checkout before checkin
        )

def test_cancellation_fee_within_free_window():
    # 72 hours before check-in with 48h free window
    now = datetime(2026, 9, 1, 10, 0)
    check_in = date(2026, 9, 4) # Check in at 15:00 on Sept 4 is 77 hours away

    req = CancellationFeeRequest(
        total_paid=Decimal("1200.00"),
        check_in_date=check_in,
        check_in_time="15:00",
        cancellation_time=now,
        free_cancellation_hours=48,
        cancellation_fee_percent=Decimal("20.0"),
        rate_plan_type="STANDARD_FLEXIBLE"
    )

    res = PricingEngine.calculate_cancellation_fee(req)
    assert res.is_eligible_for_free_cancellation is True
    assert res.cancellation_fee_amount == Decimal("0.00")
    assert res.refund_amount == Decimal("1200.00")
    assert res.cancellation_status == "FULL_REFUND"

def test_cancellation_fee_after_free_window():
    # 12 hours before check-in with 48h free window
    now = datetime(2026, 9, 4, 3, 0)
    check_in = date(2026, 9, 4) # 15:00 is 12 hours away

    req = CancellationFeeRequest(
        total_paid=Decimal("1000.00"),
        check_in_date=check_in,
        check_in_time="15:00",
        cancellation_time=now,
        free_cancellation_hours=48,
        cancellation_fee_percent=Decimal("20.0"),
        rate_plan_type="STANDARD_FLEXIBLE"
    )

    res = PricingEngine.calculate_cancellation_fee(req)
    assert res.is_eligible_for_free_cancellation is False
    assert res.cancellation_fee_amount == Decimal("200.00")
    assert res.refund_amount == Decimal("800.00")
    assert res.cancellation_status == "PARTIAL_REFUND"

def test_cancellation_non_refundable():
    now = datetime(2026, 9, 1, 10, 0)
    check_in = date(2026, 9, 10)

    req = CancellationFeeRequest(
        total_paid=Decimal("1500.00"),
        check_in_date=check_in,
        check_in_time="15:00",
        cancellation_time=now,
        free_cancellation_hours=48,
        cancellation_fee_percent=Decimal("20.0"),
        rate_plan_type="NON_REFUNDABLE"
    )

    res = PricingEngine.calculate_cancellation_fee(req)
    assert res.is_eligible_for_free_cancellation is False
    assert res.cancellation_fee_amount == Decimal("1500.00")
    assert res.refund_amount == Decimal("0.00")
    assert res.cancellation_status == "NON_REFUNDABLE"
