-- Site administrator, site-wide settings, and admin-edited page text.
--
-- * users.role gains 'admin'. An admin belongs to no team (team_id NULL); every other role still needs one.
-- * site_settings: key/value switches that apply to the whole site (not one team).
-- * content_overrides: per-document edits to the built-in text. The code keeps the original text, so
--   deleting a row restores it. edits is a JSON object of { "path.to.field": "new text" }.

ALTER TABLE users DROP CONSTRAINT ck_users_role;
GO
ALTER TABLE users ADD CONSTRAINT ck_users_role CHECK (role IN ('member', 'manager', 'admin'));
GO
ALTER TABLE users ALTER COLUMN team_id INT NULL;
GO
ALTER TABLE users ADD CONSTRAINT ck_users_team_required CHECK (role = 'admin' OR team_id IS NOT NULL);
GO

CREATE TABLE site_settings (
  [key]      NVARCHAR(60)  NOT NULL CONSTRAINT pk_site_settings PRIMARY KEY,
  value      NVARCHAR(400) NOT NULL,
  updated_at DATETIME2(3)  NOT NULL CONSTRAINT df_site_settings_updated DEFAULT SYSUTCDATETIME()
);
GO
-- On by default so nothing changes until an admin turns it off.
INSERT INTO site_settings ([key], value) VALUES ('supervisor_signup', '1');
GO

CREATE TABLE content_overrides (
  doc_key    NVARCHAR(80)  NOT NULL CONSTRAINT pk_content_overrides PRIMARY KEY,
  edits      NVARCHAR(MAX) NOT NULL CONSTRAINT ck_content_overrides_edits CHECK (ISJSON(edits) = 1),
  updated_by INT NULL CONSTRAINT fk_content_overrides_user REFERENCES users(id),
  updated_at DATETIME2(3)  NOT NULL CONSTRAINT df_content_overrides_updated DEFAULT SYSUTCDATETIME()
);
GO
