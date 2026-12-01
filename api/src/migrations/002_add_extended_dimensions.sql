ALTER TABLE pageview_groups ADD COLUMN browser_version TEXT;
ALTER TABLE pageview_groups ADD COLUMN os_version TEXT;
ALTER TABLE pageview_groups ADD COLUMN browser_engine TEXT;
ALTER TABLE pageview_groups ADD COLUMN navigation_type TEXT;

DROP INDEX IF EXISTS idx_pageview_groups_unique;

-- The original unique key omitted browser_name/os_name, which were already
-- being queried as a separate dimension per row from Cloudflare -- two rows
-- sharing the same coarse key but a different browser/OS would collide on
-- upsert and silently overwrite each other (undercounting). Now that we also
-- group by browser engine/version and OS version, the key must cover every
-- dimension actually sent in the GraphQL query so each distinct Cloudflare
-- group gets its own row.
CREATE UNIQUE INDEX IF NOT EXISTS idx_pageview_groups_unique_v2
  ON pageview_groups (
    bucket_minute, request_host, request_path, country_name, device_type,
    referer_host, is_bot, browser_name, os_name, browser_version, os_version,
    browser_engine, navigation_type
  );
