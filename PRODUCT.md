# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js with TypeScript end to end, using one full-stack app for the aggregator and frontend.

## Users

Travelers comparing hotel offers for a destination, stay dates, and guest count.

## Product Purpose

Show hotel offers from two provider APIs together so travelers can compare prices for the same requested stay.

## Positioning

The demo normalizes supplier hotel products and groups exact name-and-city matches into one hotel with separate provider offers.

## Operating Context

The user searches by destination, check-in, check-out, and guest count, then sees each hotel's cheapest complete-stay price and the supplier offering it. Other supplier prices and nightly prices are not shown in the result list.

## Capabilities and Constraints

- Provider A uses 5,000 deterministic synthetic hotel products, a one-second response latency per call, and a maximum capacity of 500 requests per second.
- Provider B uses 3,500 deterministic synthetic hotel products, a one-second response latency per call, and a maximum capacity of 200 requests per second.
- Search results are cached in process for 15 minutes by destination, dates, and guest count.
- If one provider fails, return the available provider's results and identify the unavailable source.
- This demo has no booking or payment flow and does not connect to real hotel providers.

## Evidence on Hand

There are no real provider credentials, hotel listings, prices, or brand assets. All provider data and prices shown by the demo must be identified as synthetic. Property photographs are illustrative and do not represent the synthetic hotel records.

## Product Principles

- Compare offers for the complete requested stay.
- Keep the supplier behind each displayed lowest price visible.
- Make synthetic data and provider availability clear.
