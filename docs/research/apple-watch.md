# Research: getting Apple Watch runs into Iron (2026-12-09)

Question: if a friend records a run (or any workout) on an Apple Watch, what would it take for it to
show up in Iron automatically instead of being typed in?

## The hard constraint: Apple Health has no web API
- HealthKit is only available to native apps. Setup means adding the HealthKit capability to the app in Xcode, checking `isHealthDataAvailable()`, creating an `HKHealthStore` and asking the user for permission (developer.apple.com, 'Setting up HealthKit', primary).
- There is no HealthKit in Safari, no Apple Health REST API, and no OAuth a browser can use (sahha.ai blog, secondary; consistent with Apple's docs, which only describe native setup).
- So Iron as a PWA can't read the Watch directly. Every route below either goes through a native app (ours or someone else's) or through Apple's Shortcuts app.

## What a workout carries (useful for mapping)
- Apple stores workouts as `HKWorkout` samples. GPS routes are separate `HKWorkoutRoute` samples, read in batches (developer.apple.com HKWorkout / HKWorkoutRoute, primary).
- Iron already has a cardio set with `duration_sec`, `distance_m`, `steps`, `floors`, `calories` and `avg_hr` (AGENTS.md), so a run maps onto one `min` set with no schema change except an id to stop duplicate imports.

## Option A: Shortcuts automation (free, no app to build)
- Shortcuts has an event trigger for **an Apple Watch workout** (Apple Support, 'Event triggers in Shortcuts', search snippet; the page itself redirected to the guide index when fetched).
- The **Find Health Samples** action queries Health by type and date range, with filters, grouping and sorting (matthewcassinelli.com action reference).
- Catch: community reports say **'Workout' isn't one of the sample types** Shortcuts can query (r/shortcuts thread 'How to get workout data', snippet only; Reddit blocked the full read). A Shortcut would have to rebuild the run from Walking + Running Distance, Active Energy and Heart Rate samples over the last N minutes, then POST them with **Get Contents of URL**.
- Reliability: forum threads report the workout trigger not firing consistently (talk.automators.fm 'Apple Watch workout trigger not working'; r/shortcuts). Treat it as best-effort.
- Every friend would install the Shortcut once and paste in a personal Iron token.

## Option B: Health Auto Export app → Iron endpoint (easiest reliable path, the user pays)
- A third-party iPhone app that exports Apple Health data automatically to **REST APIs**, MQTT, Home Assistant and cloud storage, in JSON, CSV or GPX (healthyapps.dev; App Store listing).
- Its workout JSON (v2) has `id`, `name` ('Running'…), `start`, `end`, `duration` (s), plus optional `distance {qty, units}`, `activeEnergyBurned`, speed, elevation, location (indoor/outdoor) and metrics (help.healthyapps.dev 'Workouts – JSON Export Format', primary).
- Pricing: a 7-day trial of everything, then Free / Basic / Premium. **Background syncing is Premium** (subscription or lifetime purchase). Syncing is 'subject to iOS system limitations' (App Store listing). It also ships an 'Export Workouts' Shortcuts action.
- Fit for Iron: each friend buys it (or not) and points it at Iron's ingest URL with their token. Stable workout `id`s make imports idempotent.

## Option C: our own native iPhone app (best experience, most work)
- Wrap the existing React app with Capacitor and add a HealthKit plugin. **Cap-go/capacitor-health** supports `queryWorkouts()` (read-only `workouts` permission, paginated by anchor), plus distance, heart rate and calories, and Health Connect on Android through the same API (GitHub README). **perfood/capacitor-healthkit** is an older iOS-only alternative.
- Automatic sync needs HealthKit **background delivery**: the `com.apple.developer.healthkit.background-delivery` entitlement (iOS 15+). iOS wakes the app at most hourly for most types, and if the app fails to acknowledge three times, deliveries stop (developer.apple.com `enableBackgroundDelivery`, primary).
- Costs and distribution:
  - **Apple Developer Program: 99 USD/year** (developer.apple.com membership and enrollment pages).
  - **TestFlight**: up to 10,000 external testers. The first build needs App Review for TestFlight, and **each build expires after 90 days** (App Store Connect help, primary).
  - A free Apple ID instead: sideloaded apps stop working **7 days** after signing and must be re-signed (multiple secondary sources). Not workable for friends.
- App Review: **Guideline 5.1.3**: HealthKit data may not be used for advertising, marketing or data mining, must not be stored in iCloud, and the app must disclose which health data it collects (App Review Guidelines, primary). Iron already has no ads and stores data in Supabase, not iCloud. Guideline 4.2 (minimum functionality) is a risk for apps that are mostly a website in a wrapper; native HealthKit sync helps the case. Not researched in depth.

## Option D: Strava as the bridge (not recommended)
- The Watch → Strava sync is common, and Strava has webhooks for 'activity created' (the callback must answer within 2 s; retried up to 3 times) (developers.strava.com webhooks, primary).
- New API apps start in **single-player mode**: only the developer's own account can connect until Strava approves more. The default limit is 200 requests / 15 min, 2,000 / day (developers.strava.com getting started / rate limits, primary).
- **Deal-breaker**: since Nov 2024 Strava's API Agreement says apps **can't display a user's Strava data to any user other than that user** (support.strava.com 'API Agreement Update', primary; press.strava.com). Iron's whole point is that the group sees each other's workouts (feed, crews, boss damage), so imported Strava runs couldn't be shown there.

## Option E: manual Health export (not recommended)
- Health → profile → Export All Health Data produces a ZIP of XML (Apple Support 'Share your data in Health'). That's every metric ever, the files get large, and it's manual every time. Fine for a one-off history import, not for daily logging.

## Decisions for Iron (proposed, not built)
1. **Build one ingest endpoint first**: a Supabase Edge Function `ingest-workout` that accepts a workout (type, start, end, duration, distance, energy, avg HR, external id) with a per-user import token (hashed in a new owner-only table, revocable from More). It maps Running/Walking/Rowing/Stair to the matching Iron cardio exercise. A new `sessions.external_id` (unique per profile) makes re-sends idempotent, and the imported workout appears in the feed and tracks like any other.
2. **Phase 1, no App Store**: support Health Auto Export's JSON (Option B) and publish a free Iron Shortcut for the Apple Watch workout trigger (Option A). Both hit the same endpoint. Friends choose paid-and-reliable or free-and-best-effort.
3. **Phase 2, only if people actually use it**: a Capacitor app with Cap-go/capacitor-health and background delivery, through TestFlight (99 USD/yr, new build at least every 90 days). Health Connect on Android comes almost free with the same plugin.
4. **Skip Strava** while the API Agreement forbids showing data to other users.
5. **Keep health privacy rules**: import only workout fields (no other Health data). Imported workouts are training data (group-readable like any workout), so the import screen must say so before the first sync.
