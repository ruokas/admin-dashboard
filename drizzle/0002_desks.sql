CREATE TABLE IF NOT EXISTS desks (
 owner TEXT NOT NULL,
 space TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision > 0),
 content TEXT NOT NULL CHECK(json_valid(content)),
 PRIMARY KEY(owner,space),
 FOREIGN KEY(owner,space) REFERENCES spaces(owner,id)
);
