CREATE TABLE users (
  id TEXT PRIMARY KEY, google_sub TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX session_expiry ON sessions(expires_at);
CREATE TABLE folders (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE, position INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(user_id,id), UNIQUE(user_id,name)
);
CREATE TABLE resumes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL,
  folder_id TEXT, title TEXT NOT NULL, position INTEGER NOT NULL, deleted_at INTEGER,
  document_json TEXT NOT NULL, summary_json TEXT NOT NULL, revision INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY(user_id,id), FOREIGN KEY(user_id,folder_id) REFERENCES folders(user_id,id)
);
CREATE INDEX library_order ON resumes(user_id,deleted_at,folder_id,position);
CREATE INDEX owner_order ON resumes(user_id,position);
CREATE TABLE migrations (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, device_id TEXT NOT NULL,
  source_id TEXT NOT NULL, kind TEXT NOT NULL, destination_id TEXT NOT NULL, content_hash TEXT NOT NULL,
  PRIMARY KEY(user_id,device_id,source_id,kind)
);
CREATE TABLE ai_usage (
  subject_hash TEXT NOT NULL, window_start INTEGER NOT NULL, request_count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL, PRIMARY KEY(subject_hash,window_start)
);
