import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import time
import uuid

from app.routers import pricing, recommendations

app = FastAPI(
    title="TripSphere Pricing & Recommendation Microservice",
    version="1.0.0",
    description="High-precision financial pricing engine and multi-factor property recommendation service for TripSphere."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3300").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_process_time_and_request_id(request: Request, call_next):
    request_id = request.headers.get("x-request-id", str(uuid.uuid4()))
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["x-process-time"] = f"{process_time:.4f}s"
    response.headers["x-request-id"] = request_id
    return response

@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "UP",
        "service": "pricing-service",
        "timestamp": time.time(),
        "version": "1.0.0"
    }

app.include_router(pricing.router, prefix="/api/v1")
app.include_router(recommendations.router, prefix="/api/v1")
