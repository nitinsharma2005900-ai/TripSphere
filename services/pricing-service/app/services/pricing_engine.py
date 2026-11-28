from decimal import Decimal, ROUND_HALF_UP
from datetime import date, timedelta, datetime, timezone
from zoneinfo import ZoneInfo
from typing import Tuple, List
from app.models.schemas import (
    PricingRequest, PriceBreakdownResponse, NightRateDetail,
    CancellationFeeRequest, CancellationFeeResponse
)

TWO_PLACES = Decimal("0.01")

def quantize(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

class PricingEngine:
    # Seasonal multipliers by month
    SEASONAL_MONTH_MULTIPLIERS = {
        1: Decimal("1.10"),  # New Year / Winter vacation
        2: Decimal("1.00"),  # Low season
        3: Decimal("1.05"),  # Early spring
        4: Decimal("1.15"),  # Spring break
        5: Decimal("1.20"),  # Late spring
        6: Decimal("1.30"),  # Summer peak
        7: Decimal("1.40"),  # Summer peak
        8: Decimal("1.35"),  # Summer peak
        9: Decimal("1.15"),  # Early autumn
        10: Decimal("1.10"), # Autumn foliage
        11: Decimal("1.00"), # Off-peak
        12: Decimal("1.35"), # Christmas / Holiday peak
    }

    WEEKEND_MULTIPLIER = Decimal("1.15") # Friday & Saturday nights

    @classmethod
    def calculate_nightly_breakdown(cls, base_price: Decimal, check_in: date, check_out: date, occupancy_ratio: Decimal = Decimal("0"), nightly_base_rates=None) -> Tuple[List[NightRateDetail], Decimal]:
        breakdown: List[NightRateDetail] = []
        current = check_in
        total_rate = Decimal("0.00")

        while current < check_out:
            # Friday is weekday 4, Saturday is weekday 5
            is_weekend = current.weekday() in (4, 5)
            month_mult = cls.SEASONAL_MONTH_MULTIPLIERS.get(current.month, Decimal("1.00"))
            
            combined_mult = month_mult * (cls.WEEKEND_MULTIPLIER if is_weekend else Decimal("1.00"))
            demand_multiplier = Decimal("1.10") if occupancy_ratio >= Decimal("0.85") else Decimal("1.05") if occupancy_ratio >= Decimal("0.65") else Decimal("1")
            daily_base = (nightly_base_rates or {}).get(current.isoformat(), base_price)
            combined_mult *= demand_multiplier
            effective = quantize(daily_base * combined_mult)
            total_rate += effective

            breakdown.append(NightRateDetail(
                date=current.isoformat(),
                base_rate=quantize(daily_base),
                seasonal_multiplier=quantize(combined_mult),
                effective_rate=effective,
                is_weekend=is_weekend
            ))
            current += timedelta(days=1)

        return breakdown, total_rate

    @classmethod
    def calculate_pricing(cls, req: PricingRequest) -> PriceBreakdownResponse:
        nights = (req.check_out_date - req.check_in_date).days
        if nights <= 0:
            raise ValueError("Reservation must be at least 1 night")

        nightly_breakdown, single_room_nights_total = cls.calculate_nightly_breakdown(
            req.base_price_per_night, req.check_in_date, req.check_out_date, req.occupancy_ratio, req.nightly_base_rates
        )

        room_subtotal = quantize(single_room_nights_total * Decimal(req.rooms_count))

        # Rate plan discount
        plan_discount_pct = req.rate_plan_discount_percent / Decimal("100")
        rate_plan_discount = quantize(room_subtotal * plan_discount_pct)

        # Promo code discount
        promo_discount = Decimal("0.00")
        if req.promo_code:
            code = req.promo_code.strip().upper()
            if code == "LUXURY15":
                promo_discount = quantize((room_subtotal - rate_plan_discount) * Decimal("0.15"))
            elif code == "FIRSTESCAPE":
                promo_discount = quantize(Decimal("50.00") * Decimal(req.rooms_count))
            elif code == "SUMMER20":
                promo_discount = quantize((room_subtotal - rate_plan_discount) * Decimal("0.20"))

        total_discount = quantize(rate_plan_discount + promo_discount)
        if total_discount > room_subtotal:
            total_discount = room_subtotal

        net_room_amount = quantize(room_subtotal - total_discount)

        # Taxes and Fees
        tax_amount = quantize(net_room_amount * (req.tax_rate_percent / Decimal("100")))
        service_fee = quantize(net_room_amount * (req.service_fee_percent / Decimal("100")))
        cleaning_fee = quantize(req.cleaning_fee * Decimal(req.rooms_count))

        total_amount = quantize(net_room_amount + tax_amount + service_fee + cleaning_fee)
        avg_nightly = quantize(net_room_amount / Decimal(nights * req.rooms_count))

        return PriceBreakdownResponse(
            nights_count=nights,
            rooms_count=req.rooms_count,
            base_rate_per_night=quantize(req.base_price_per_night),
            average_effective_nightly_rate=avg_nightly,
            room_subtotal=room_subtotal,
            rate_plan_discount=rate_plan_discount,
            promo_discount=promo_discount,
            total_discount=total_discount,
            net_room_amount=net_room_amount,
            tax_rate_percent=req.tax_rate_percent,
            tax_amount=tax_amount,
            service_fee=service_fee,
            cleaning_fee=cleaning_fee,
            total_amount=total_amount,
            currency=req.currency,
            nightly_breakdown=nightly_breakdown
        )

    @classmethod
    def calculate_cancellation_fee(cls, req: CancellationFeeRequest) -> CancellationFeeResponse:
        now = req.cancellation_time or datetime.now(timezone.utc)
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)
        try:
            hour, minute = map(int, req.check_in_time.split(":"))
        except Exception:
            hour, minute = 15, 0

        check_in_dt = datetime(
            req.check_in_date.year, req.check_in_date.month, req.check_in_date.day,
            hour, minute, tzinfo=ZoneInfo(req.check_in_timezone)
        )

        diff = check_in_dt - now
        hours_before = Decimal(str(max(0.0, diff.total_seconds() / 3600.0)))

        # Non-refundable plans do not permit refund
        if req.rate_plan_type == "NON_REFUNDABLE":
            fee = quantize(req.total_paid)
            refund = Decimal("0.00")
            return CancellationFeeResponse(
                is_eligible_for_free_cancellation=False,
                hours_before_check_in=quantize(hours_before),
                cancellation_fee_amount=fee,
                refund_amount=refund,
                cancellation_status="NON_REFUNDABLE",
                reason="Selected rate plan is non-refundable."
            )

        # Free cancellation threshold
        free_thresh = Decimal(str(req.free_cancellation_hours))
        if hours_before >= free_thresh:
            return CancellationFeeResponse(
                is_eligible_for_free_cancellation=True,
                hours_before_check_in=quantize(hours_before),
                cancellation_fee_amount=Decimal("0.00"),
                refund_amount=quantize(req.total_paid),
                cancellation_status="FULL_REFUND",
                reason=f"Cancelled {hours_before:.1f}h before check-in (free window: {req.free_cancellation_hours}h)."
            )
        else:
            fee_pct = req.cancellation_fee_percent / Decimal("100")
            fee = quantize(req.total_paid * fee_pct)
            refund = quantize(req.total_paid - fee)
            return CancellationFeeResponse(
                is_eligible_for_free_cancellation=False,
                hours_before_check_in=quantize(hours_before),
                cancellation_fee_amount=fee,
                refund_amount=refund,
                cancellation_status="PARTIAL_REFUND",
                reason=f"Late cancellation penalty of {req.cancellation_fee_percent}% applied."
            )
