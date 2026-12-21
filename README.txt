Florida GIS | SOCDS Building Permits

Deploy this folder at the root of a Vercel project with framework Other, no build command and Node 22 or 24. Keep the api folder alongside index.html. The existing sign-in and external map services are unchanged. Do not use client-side sign-in to protect confidential data.

Open GIS layers, select SOCDS Building Permits or choose a county shortcut. Click a polygon to see authorized housing units. The embedded HUD preliminary CSV covers 33 jurisdictions and both years. November and December 2026 were zero throughout the supplied export and may be unpublished. Boundaries use 2025 Census TIGER/Line. Unincorporated areas exclude all incorporated municipalities.

The HUD report link in each popup opens the filtered official report. Review the HUD site terms there. Only if you accept them and authorize server-side acceptance for automated requests, set HUD_TERMS_ACCEPTED=true in Vercel Project Settings > Environment Variables and redeploy. The function submits the terms form when required. No saved cookies are needed.

On first layer activation per page load the app requests /api/permits. Successful responses can be cached for six hours. Reload to check again. HUD report plus a date means all 33 records passed validation. Saved HUD CSV means the embedded export is in use. The live parser was tested against simulated report tables, not the gated live report. If HUD requires browser rendering, changes markup or blocks the request the CSV remains available. Open /api/permits on the deployed domain to check for JSON data or a 503 error. Local file use has no server refresh.
