CREATE TABLE duos (
 id TEXT PRIMARY KEY,
 first_key TEXT UNIQUE NOT NULL,
 second_key TEXT UNIQUE,
 invitation TEXT UNIQUE,
 expires INTEGER,
 revision INTEGER NOT NULL DEFAULT 1,
 data TEXT NOT NULL
);
