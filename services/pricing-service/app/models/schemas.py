from pydantic import BaseModel, Field, field_validator
from typing import List, Optional, Dict
from decimal import Decimal
from datetime import date, datetime
from zoneinfo import ZoneInfo

class NightRateDetail(BaseModel):
    date: str
    base_rate: Decimal
    seasonal_multiplier: Decimal
    effective_rate: Decimal
    is_weekend: bool

class PricingRequest(BaseModel):
    base_price_per_night: Decimal = Field(..., gt=0, description="Base night price before rules")
    check_in_date: date = Field(..., description="Check-in date (YYYY-MM-DD)")
    check_out_date: date = Field(..., description="Check-out date (YYYY-MM-DD)")
    rooms_count: int = Field(default=1, ge=1, le=20)
    guests_count: int = Field(default=2, ge=1, le=50)
    rate_plan_type: str = Field(default="STANDARD_FLEXIBLE")
    rate_plan_discount_percent: Decimal = Field(default=Decimal("0.0"), ge=0, le=100)
    promo_code: Optional[str] = None
    tax_rate_percent: Decimal = Field(default=Decimal("12.0"), ge=0, le=50)
    service_fee_percent: Decimal = Field(default=Decimal("5.0"), ge=0, le=20)
    cleaning_fee: Decimal = Field(default=Decimal("0.0"), ge=0)
    currency: str = Field(default="USD", pattern="^USD$")
    occupancy_ratio: Decimal = Field(default=Decimal("0"), ge=0, le=1)
    nightly_base_rates: Dict[str, Decimal] = Field(default_factory=dict)

    @field_validator("check_out_date")
    @classmethod
    def validate_dates(cls, v: date, info):
        check_in = info.data.get("check_in_date")
        if check_in and v <= check_in:
            raise ValueError("check_out_date must be strictly after check_in_date")
        if check_in and (v - check_in).days > 60:
            raise ValueError("Stays are limited to 60 nights")
        return v

    @field_validator("nightly_base_rates")
    @classmethod
    def validate_nightly_rates(cls, value):
        for key, amount in value.items():
            date.fromisoformat(key)
            if not amount.is_finite() or amount <= 0:
                raise ValueError("Nightly rates must be positive finite amounts")
        return value

class PriceBreakdownResponse(BaseModel):
    nights_count: int
    rooms_count: int
    base_rate_per_night: Decimal
    average_effective_nightly_rate: Decimal
    room_subtotal: Decimal
    rate_plan_discount: Decimal
    promo_discount: Decimal
    total_discount: Decimal
    net_room_amount: Decimal
    tax_rate_percent: Decimal
    tax_amount: Decimal
    service_fee: Decimal
    cleaning_fee: Decimal
    total_amount: Decimal
    currency: str
    nightly_breakdown: List[NightRateDetail]

class CancellationFeeRequest(BaseModel):
    check_in_timezone: str = Field(default="UTC")
    total_paid: Decimal = Field(..., gt=0)
    check_in_date: date
    check_in_time: str = Field(default="15:00")
    cancellation_time: Optional[datetime] = None
    free_cancellation_hours: int = Field(default=48, ge=0)
    cancellation_fee_percent: Decimal = Field(default=Decimal("15.0"), ge=0, le=100)
    rate_plan_type: str = Field(default="STANDARD_FLEXIBLE")

class CancellationFeeResponse(BaseModel):
    is_eligible_for_free_cancellation: bool
    hours_before_check_in: Decimal
    cancellation_fee_amount: Decimal
    refund_amount: Decimal
    cancellation_status: str
    reason: str

class PropertyItem(BaseModel):
    id: str
    title: str
    city: str
    country: str
    latitude: float
    longitude: float
    star_rating: float
    guest_review_score: float
    review_count: int
    base_price_per_night: Decimal
    category: str
    amenities: List[str]
    available_rooms: int

class SearchRecommendationRequest(BaseModel):
    destination: Optional[str] = None
    check_in_date: Optional[date] = None
    check_out_date: Optional[date] = None
    guests_count: int = Field(default=1, ge=1, le=50)
    min_price: Optional[Decimal] = None
    max_price: Optional[Decimal] = None
    categories: Optional[List[str]] = None
    min_rating: Optional[float] = None
    sort_by: str = Field(default="recommended") # recommended, price_asc, price_desc, rating
    properties: List[PropertyItem] = Field(max_length=1000)

class RankedPropertyItem(BaseModel):
    property: PropertyItem
    ranking_score: float
    match_factors: Dict[str, float]
    estimated_nightly_price: Decimal
    is_available: bool

class DestinationMetric(BaseModel):
    city: str
    country: str
    average_daily_rate: Decimal
    total_properties: int
    demand_index: float
    popularity_score: float
    best_season: str
