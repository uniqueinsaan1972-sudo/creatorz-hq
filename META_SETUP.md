# Free setup: YouTube + Facebook + Instagram (no Publer)

## 0. Database + functions (once)
- Run `supabase/migrations/0009_publer.sql` (adds the `via` column the app now uses). 0001-0008 must already be applied.
- `supabase functions deploy oauth-start oauth-callback disconnect-account publishing-actions publish-worker publer-connect`
- Secrets (APP_URL = your live site, no trailing slash):
  `supabase secrets set APP_URL=https://creatorz-hq.vercel.app META_APP_ID=... META_APP_SECRET=...`
  (plus the Google ones for YouTube: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, TOKEN_ENC_KEY, WORKER_SECRET)
- Vercel env vars: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, then redeploy.

## 1. Instagram + Facebook Page prerequisites
- A Facebook Page you admin.
- Instagram account switched to Professional (Creator or Business): Instagram app > Settings > Account type.
- Link it to the Page: Facebook Page > Settings > Linked accounts > Instagram.

## 2. Meta app (free, Development mode, no review)
1. developers.facebook.com > My Apps > Create app. Type: Business (or "Other" > Business).
2. Add the **Facebook Login** product. Valid OAuth Redirect URI:
   `https://sznkykqsnherbhelkghi.supabase.co/functions/v1/oauth-callback`
3. If the dashboard asks for use cases, pick "Manage everything on your Page" and the Instagram content-publishing one,
   and add these permissions: pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic,
   instagram_content_publish, business_management.
4. App settings > Basic: copy App ID and App Secret into the secrets above. Leave the app in **Development** mode.
5. Only people with a role on the app (App roles > Roles) can connect. Add friends there as Testers, and they must accept.

## 3. Connect
Settings > Connected platforms > Connect Facebook. One login connects the Page and its linked Instagram.
Posts: Facebook = Page video, Instagram = Reel. Instagram Reels need 9:16-ish MP4 (H.264/AAC), up to 90s.

## If your Meta app shows "Facebook Login for Business" (with Configurations)
That dashboard needs a Configuration instead of scopes:
1. Facebook Login for Business > Configurations > Create configuration.
2. Login variation: "General". Token: "Access token" (user access token, not system user).
3. Permissions: pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish, business_management.
4. Save, copy the Configuration ID, then `supabase secrets set META_CONFIG_ID=<id>` and redeploy oauth-start.
Without META_CONFIG_ID the app uses the classic `scope` login.
