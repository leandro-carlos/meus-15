CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text UNIQUE NOT NULL CHECK (email = lower(trim(email))),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE TABLE party (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{"name":"","date":null}' CHECK (jsonb_typeof(data)='object')
);
CREATE TABLE preferences (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{"theme":"system","noticeDays":7,"visibleWidgets":["summary","commitments","counts","byCategory","monthlyPayments","paidEvolution","forecast"]}' CHECK (jsonb_typeof(data)='object')
);
CREATE TABLE categories (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL CHECK (jsonb_typeof(data)='object')
);
CREATE INDEX categories_owner ON categories(owner_id);
CREATE TABLE suppliers (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL CHECK (jsonb_typeof(data)='object')
);
CREATE INDEX suppliers_owner ON suppliers(owner_id);
CREATE TABLE items (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL CHECK (
    jsonb_typeof(data)='object' AND data->>'id'=id::text
    AND jsonb_typeof(data->'installments')='array'
    AND jsonb_typeof(data->'payments')='array'
    AND jsonb_typeof(data->'adjustments')='array'
    AND jsonb_typeof(data->'refunds')='array'
    AND (data->>'quantity')::numeric > 0
    AND (data->>'unitAmount')::numeric >= 0
  ),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX items_owner ON items(owner_id);
CREATE TABLE idempotency (
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key text NOT NULL,
  fingerprint text NOT NULL,
  response jsonb NOT NULL,
  status integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,key)
);
CREATE TABLE attachments (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  target text NOT NULL CHECK (target IN ('item','payment','refund')),
  target_id uuid NOT NULL,
  kind text NOT NULL,
  description text NOT NULL DEFAULT '',
  name text NOT NULL,
  mime text NOT NULL,
  size integer NOT NULL CHECK(size>0),
  preview_size integer NOT NULL DEFAULT 0 CHECK(preview_size>=0),
  storage_key uuid NOT NULL,
  preview_key uuid,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(target<>'item' OR target_id=item_id)
);
CREATE INDEX attachments_owner_item ON attachments(owner_id,item_id);
