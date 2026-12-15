CREATE TABLE project_backup (
  owner TEXT NOT NULL,
  space TEXT NOT NULL,
  revision INTEGER NOT NULL,
  raw TEXT,
  PRIMARY KEY(owner, space),
  FOREIGN KEY(owner, space) REFERENCES spaces(owner, id)
);
--> statement-breakpoint
CREATE TABLE projects (
  owner TEXT NOT NULL,
  space TEXT NOT NULL,
  id TEXT NOT NULL,
  position INTEGER NOT NULL,
  data TEXT NOT NULL CHECK(json_valid(data)),
  PRIMARY KEY(owner,space,id),
  FOREIGN KEY(owner,space) REFERENCES spaces(owner,id)
);
--> statement-breakpoint
CREATE TABLE tasks (
  owner TEXT NOT NULL,
  space TEXT NOT NULL,
  id TEXT NOT NULL,
  project TEXT,
  position INTEGER NOT NULL,
  data TEXT NOT NULL CHECK(json_valid(data)),
  PRIMARY KEY(owner,space,id),
  FOREIGN KEY(owner,space) REFERENCES spaces(owner,id),
  FOREIGN KEY(owner,space,project) REFERENCES projects(owner,space,id)
);
--> statement-breakpoint
CREATE INDEX tasks_by_project ON tasks(owner,space,project);
--> statement-breakpoint
ALTER TABLE spaces ADD COLUMN separated INTEGER NOT NULL DEFAULT 0;
