-- Baseline schema. Written for SQL Server so the same file runs on local SQL Server Express
-- and on Azure SQL. Timestamps are UTC DATETIME2; JSON answers/results are NVARCHAR(MAX).

CREATE TABLE teams (
  id           INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_teams PRIMARY KEY,
  name         NVARCHAR(200) NOT NULL,
  invite_code  NVARCHAR(16)  NOT NULL CONSTRAINT uq_teams_invite UNIQUE,
  allow_signup BIT NOT NULL CONSTRAINT df_teams_allow_signup DEFAULT 1,
  gate_enabled BIT NOT NULL CONSTRAINT df_teams_gate_enabled DEFAULT 1,
  created_at   DATETIME2(3) NOT NULL CONSTRAINT df_teams_created DEFAULT SYSUTCDATETIME()
);

CREATE TABLE users (
  id            INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_users PRIMARY KEY,
  team_id       INT NOT NULL CONSTRAINT fk_users_team REFERENCES teams(id),
  name          NVARCHAR(200) NOT NULL,
  email         NVARCHAR(320) NOT NULL CONSTRAINT uq_users_email UNIQUE,
  -- NULL once an account signs in through Entra and has no local password.
  pw_hash       NVARCHAR(200) NULL,
  role          NVARCHAR(10) NOT NULL CONSTRAINT ck_users_role CHECK (role IN ('member', 'manager')),
  must_change   BIT NOT NULL CONSTRAINT df_users_must_change DEFAULT 0,
  -- Bumped on password reset so existing sessions stop working.
  auth_version  INT NOT NULL CONSTRAINT df_users_auth_version DEFAULT 0,
  last_login    DATETIME2(3) NULL,
  login_count   INT NOT NULL CONSTRAINT df_users_login_count DEFAULT 0,
  created_at    DATETIME2(3) NOT NULL CONSTRAINT df_users_created DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_users_team ON users(team_id);

CREATE TABLE responses (
  id         INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_responses PRIMARY KEY,
  user_id    INT NOT NULL CONSTRAINT fk_responses_user REFERENCES users(id),
  test       NVARCHAR(40) NOT NULL,
  answers    NVARCHAR(MAX) NOT NULL CONSTRAINT ck_responses_answers CHECK (ISJSON(answers) = 1),
  result     NVARCHAR(MAX) NOT NULL CONSTRAINT ck_responses_result CHECK (ISJSON(result) = 1),
  created_at DATETIME2(3) NOT NULL CONSTRAINT df_responses_created DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_responses_user_test ON responses(user_id, test, created_at);

CREATE TABLE progress (
  user_id      INT NOT NULL CONSTRAINT fk_progress_user REFERENCES users(id),
  module       NVARCHAR(40) NOT NULL,
  completed_at DATETIME2(3) NOT NULL CONSTRAINT df_progress_completed DEFAULT SYSUTCDATETIME(),
  CONSTRAINT pk_progress PRIMARY KEY (user_id, module)
);

CREATE TABLE team_plan (
  team_id  INT NOT NULL CONSTRAINT fk_team_plan_team REFERENCES teams(id),
  module   NVARCHAR(40) NOT NULL,
  position INT NOT NULL,
  CONSTRAINT pk_team_plan PRIMARY KEY (team_id, module)
);
