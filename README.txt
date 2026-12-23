Florida GIS | Production source
Use the existing Vercel project florida. Production requires the sensitive variables FL_GIS_SHEET_ID and FL_GIS_FALLBACK already set on the project. These values are intentionally excluded. The login uses /api/access. Re-deployments may require signing in again. The Vercel build runs node build.js to restore three compressed datasets from data/ into dist/script.js. Keep the numbered parts together. Edit script.js in the root. Use the built dist folder for static assets.

Florida GIS | Automatic Local Market Trends

One-time Vercel deployment
1. Extract the ZIP. Put the contents at the existing project's root, keeping api/ next to index.html, script.js, package.json and vercel.json. Preserve any unrelated files and merge existing project settings if needed.
2. Use framework Other, Node 24.x, default npm installation, the build settings in vercel.json and no custom output folder. Deploy to Production through the linked repository or run npx vercel link in this folder, choose your existing project, then run npx vercel --prod. Verify the project name before deploying.
3. Visit /api/market on the production domain. Confirm current.dates contains the latest published YYYYMM and stale is false. The first request may show history as null during the background import. Check again in five minutes. Confirm history.dates and history.parts exist, then test /api/market?year=2025.
4. In the map, check the status underneath Month, change the metric and select a historical month. Verify the daily scheduled job in Vercel. No Realtor.com API key or separate database is required.

How it works
The public Realtor.com Research ZIP current release is checked on demand with a one-hour cache. A visible map polls every 15 minutes. A daily production job (10:00 UTC schedule) also checks for updates without visitors. On the Hobby plan the job can run within the scheduled hour. Corrections to historical months are checked daily. This is polling, so updates follow publication of the downloadable CSV files, not an instantaneous website event.

The API filters for Florida, validates all seven metrics and YoY columns, and stores the current release and compressed yearly history in Vercel Runtime Cache. The current release takes precedence when both sources include it. The cache can be evicted. A cold import can download over 800 MB on the server. ETags reduce repeat downloads. Monitor function usage and error logs. Earlier years are fetched by the browser on selection. New ZIPs without a Census boundary remain table-only.

If the feed is incomplete, the map retains previous data and shows a warning. The original November 2026 snapshot remains available. On file:// or static-only hosting automatic refresh is disabled or unavailable. This does not change the existing HUD permits integration, parcel services or client-side login. The public market API contains only public Florida market data.

Florida GIS | SOCDS Building Permits

Deploy this folder at the root of a Vercel project with framework Other, the build settings in vercel.json and Node 22 or 24. Keep the api folder alongside index.html. Login is now checked on the server. Do not use client-side sign-in to protect confidential data.

Open GIS layers, select SOCDS Building Permits or use the county and reporting area menus. Click a polygon to see authorized housing units. The embedded HUD preliminary CSV covers 377 reporting areas across all 67 Florida counties and both years. November and December 2026 were zero throughout the supplied export and may be unpublished. Boundaries use 2025 Census TIGER/Line. Unincorporated areas exclude all incorporated municipalities.

The HUD report link in each popup opens the filtered official report. Review the HUD site terms there. Only if you accept them and authorize server-side acceptance for automated requests, set HUD_TERMS_ACCEPTED=true in Vercel Project Settings > Environment Variables and redeploy. The function submits the terms form when required. No saved cookies are needed.

SOCDS checks the HUD report when opened, hourly while visible and during the daily Vercel job. Valid results are cached for six hours. If HUD does not respond, the API uses the most recent validated HUD snapshot available from reports/florida-permits.json or cache. It labels this fallback and shows its date. Years start at 2025. The popup compares the selected year with the prior year when available. The last activity date is based on positive reported units.

For the authorized HUD backup, run node scripts/refresh-hud.js with HUD_TERMS_ACCEPTED=true after accepting the HUD terms. You can also supply a downloaded HUD report HTML path as an argument. Only changed, validated snapshots should be committed.

Use Refresh Data under Month to recheck the current and historical Realtor.com files immediately. This preserves filters and keeps the last valid values on failure.

Source and coverage
The 27,144 values come from the supplied SOCDS monthly preliminary export for 2025 and 2026. Shading represents authorized housing units, not the number of permit documents. The map uses the same six annual classes across both years. The statewide URL is linked in each popup. GitHub Pages serves the embedded figures without the Vercel function.

Boundaries are approximate display geographies derived from Census TIGER/Line 2025 PLACE and COUNTY polygons. County-only records use the county shape. Jacksonville-Duval excludes the four separately reported municipalities. Municipalities without a separate report inside unincorporated-area counties are left unshaded. Unshaded land does not mean zero permits. The county selector zooms without hiding adjacent features.
https://www2.census.gov/geo/tiger/TIGER2025/PLACE/tl_2025_12_place.zip
https://www2.census.gov/geo/tiger/TIGER2025/COUNTY/tl_2025_us_county.zip
