Florida GIS | SOCDS Building Permits

Deploy this folder at the root of a Vercel project with framework Other, no build command and Node 22 or 24. Keep the api folder alongside index.html. The existing sign-in and external map services are unchanged. Do not use client-side sign-in to protect confidential data.

Open GIS layers, select SOCDS Building Permits or use the county and reporting area menus. Click a polygon to see authorized housing units. The embedded HUD preliminary CSV covers 377 reporting areas across all 67 Florida counties and both years. November and December 2026 were zero throughout the supplied export and may be unpublished. Boundaries use 2025 Census TIGER/Line. Unincorporated areas exclude all incorporated municipalities.

The HUD report link in each popup opens the filtered official report. Review the HUD site terms there. Only if you accept them and authorize server-side acceptance for automated requests, set HUD_TERMS_ACCEPTED=true in Vercel Project Settings > Environment Variables and redeploy. The function submits the terms form when required. No saved cookies are needed.

On first layer activation per page load the app requests /api/permits. Successful responses can be cached for six hours. Reload to check again. HUD report plus a date means all 377 reporting areas passed validation. Saved HUD CSV means the embedded export is in use. The live parser was tested against simulated report tables, not the gated live report. If HUD requires browser rendering, changes markup or blocks the request the CSV remains available. Open /api/permits on the deployed domain to check for JSON data or a 503 error. Local file use has no server refresh.

Source and coverage
The 27,144 values come from the supplied SOCDS monthly preliminary export for 2025 and 2026. Shading represents authorized housing units, not the number of permit documents. The map uses the same six annual classes across both years. The statewide URL is linked in each popup. GitHub Pages serves the embedded figures without the Vercel function.

Boundaries are approximate display geographies derived from Census TIGER/Line 2025 PLACE and COUNTY polygons. County-only records use the county shape. Jacksonville-Duval excludes the four separately reported municipalities. Municipalities without a separate report inside unincorporated-area counties are left unshaded. Unshaded land does not mean zero permits. The county selector zooms without hiding adjacent features.
https://www2.census.gov/geo/tiger/TIGER2025/PLACE/tl_2025_12_place.zip
https://www2.census.gov/geo/tiger/TIGER2025/COUNTY/tl_2025_us_county.zip
