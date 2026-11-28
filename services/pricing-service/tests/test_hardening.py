from datetime import date, datetime, timezone
from decimal import Decimal
import pytest
from pydantic import ValidationError
from app.models.schemas import PricingRequest, CancellationFeeRequest
from app.services.pricing_engine import PricingEngine

def request(**kwargs):
    return PricingRequest(base_price_per_night=Decimal('100.05'), check_in_date=date(2030,2,4), check_out_date=date(2030,2,6), **kwargs)

def test_occupancy_surcharge_is_applied_with_decimal_precision():
    base = PricingEngine.calculate_pricing(request())
    high = PricingEngine.calculate_pricing(request(occupancy_ratio=Decimal('0.90')))
    assert high.room_subtotal > base.room_subtotal
    assert high.room_subtotal == sum(n.effective_rate for n in high.nightly_breakdown)
    assert high.total_amount == high.net_room_amount + high.tax_amount + high.service_fee + high.cleaning_fee

def test_manager_nightly_rate_override_changes_the_authoritative_quote():
    base = PricingEngine.calculate_pricing(request())
    custom = PricingEngine.calculate_pricing(request(nightly_base_rates={'2030-02-04':Decimal('200.10')}))
    assert custom.room_subtotal == base.room_subtotal + Decimal('100.05')
    assert custom.nightly_breakdown[0].base_rate == Decimal('200.10')

def test_cancellation_boundary_uses_property_timezone():
    def calculate(now):
        return PricingEngine.calculate_cancellation_fee(CancellationFeeRequest(total_paid=Decimal('100.00'),check_in_date=date(2030,1,15),check_in_timezone='Asia/Tokyo',cancellation_time=now,free_cancellation_hours=48))
    boundary = calculate(datetime(2030,1,13,6,0,0,tzinfo=timezone.utc))
    late = calculate(datetime(2030,1,13,6,0,1,tzinfo=timezone.utc))
    assert boundary.refund_amount == Decimal('100.00')
    assert late.refund_amount == Decimal('85.00')

@pytest.mark.parametrize('overrides', [
    {'check_out_date':date(2031,1,1)}, {'currency':'EUR'},
    {'nightly_base_rates':{'2030-02-04':Decimal('-1')}}, {'occupancy_ratio':Decimal('1.1')},
])
def test_invalid_financial_inputs_are_rejected(overrides):
    args = dict(base_price_per_night=Decimal('100'),check_in_date=date(2030,2,4),check_out_date=date(2030,2,6))
    with pytest.raises(ValidationError):
        PricingRequest(**(args | overrides))
