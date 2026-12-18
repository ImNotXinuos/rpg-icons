-- PostgreSQL foundation for Хроники титанов.
-- Apply once to a dedicated database. Currency and rewards must only be changed by trusted server code.
BEGIN;

CREATE TABLE IF NOT EXISTS players (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  auth_subject TEXT NOT NULL UNIQUE,
  nickname VARCHAR(24) NOT NULL,
  level SMALLINT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 250),
  experience BIGINT NOT NULL DEFAULT 0 CHECK (experience >= 0),
  power BIGINT NOT NULL DEFAULT 0 CHECK (power >= 0),
  silver BIGINT NOT NULL DEFAULT 0 CHECK (silver >= 0),
  crystals BIGINT NOT NULL DEFAULT 0 CHECK (crystals >= 0),
  energy SMALLINT NOT NULL DEFAULT 12 CHECK (energy BETWEEN 0 AND 12),
  energy_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS item_catalog (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('weapon','helmet','shield','boots','gloves','amulet','ring','material','consumable')),
  rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common','uncommon','rare','epic','legendary','mythic')),
  power_bonus INTEGER NOT NULL DEFAULT 0 CHECK (power_bonus >= 0),
  icon_path TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS player_inventory (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_id BIGINT NOT NULL REFERENCES item_catalog(id),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(player_id,item_id)
);

CREATE TABLE IF NOT EXISTS player_equipment (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('weapon','helmet','shield','boots','gloves','amulet','ring')),
  inventory_id BIGINT NOT NULL REFERENCES player_inventory(id) ON DELETE CASCADE,
  equipped_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(player_id,slot),
  UNIQUE(inventory_id)
);

CREATE TABLE IF NOT EXISTS player_materials (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  material_code TEXT NOT NULL,
  quantity BIGINT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY(player_id,material_code)
);

CREATE TABLE IF NOT EXISTS daily_claims (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  reward_code TEXT NOT NULL,
  claimed_on DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY(player_id,reward_code,claimed_on)
);

CREATE TABLE IF NOT EXISTS quest_progress (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  quest_code TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0),
  completed_on DATE,
  claimed_on DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(player_id,quest_code)
);

CREATE TABLE IF NOT EXISTS battle_records (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  battle_type TEXT NOT NULL CHECK (battle_type IN ('arena','league','adventure','event')),
  opponent_code TEXT NOT NULL,
  won BOOLEAN NOT NULL,
  silver_reward BIGINT NOT NULL DEFAULT 0 CHECK (silver_reward >= 0),
  experience_reward BIGINT NOT NULL DEFAULT 0 CHECK (experience_reward >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS player_activity (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_battles_player_created ON battle_records(player_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_player_created ON player_activity(player_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_player ON player_inventory(player_id);

COMMIT;
