# Frontend assumptions

- The RVCE mess operates in Asia/Kolkata. Meal times, rating windows and the end of the rating day use that timezone. The mock timetable uses 07:30–09:30, 12:30–14:30, 16:30–18:00 and 19:30–21:30.
- Demo menus, students, reports, costs and poll responses are seeded examples. The daily target is ₹32,000 and planned servings vary by meal. The budget compares costs for planned portions.
- Like/dislike and stars are independent nullable fields. Each student can submit one deviation for a particular planned dish and meal. Identical replacement text counts toward the same deviation, with three distinct students needed for confirmation.
- Administrators can see anonymous issue details and optional photos. Student meal details show issue descriptions without photos. The mock stores photos as inline JPEG, PNG or WebP under 1 MB. Production can use signed upload URLs with a corresponding API contract update.
- Dish rankings in reports use ratings of meals containing the dish. Suggestions and favourites are current totals because the API model has no vote timestamps. The printable report can be saved as PDF from the browser.
- The mock API extends the documented routes with logout, poll detail, admin record lists and item creation to support the specified screens. Zod schemas document the exact DTOs.
- Offline changes retain the latest rating or vote per record and the latest report for each planned dish. Reconnection attempts each queued change against the API. If its rating or poll window has since closed, the app reports that the change expired.
- Mock mode is controlled by the build environment. Keep it disabled on real deployments. The mock service worker is used for local data and the Workbox worker is used in API mode for installation, shell caching and update prompts. Push notifications require a backend.
- Menu images are represented by an original illustration and meal icons. The UI bundles Inter and uses system fallbacks for unsupported glyphs.
