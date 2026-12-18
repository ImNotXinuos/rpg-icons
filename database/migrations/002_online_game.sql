BEGIN;
CREATE TABLE IF NOT EXISTS players (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nickname VARCHAR(32) NOT NULL,
  level SMALLINT NOT NULL DEFAULT 1 CHECK(level BETWEEN 1 AND 250),
  experience BIGINT NOT NULL DEFAULT 0 CHECK(experience >= 0),
  power BIGINT NOT NULL DEFAULT 100 CHECK(power >= 0),
  silver BIGINT NOT NULL DEFAULT 1000 CHECK(silver >= 0),
  gold BIGINT NOT NULL DEFAULT 0 CHECK(gold >= 0),
  energy SMALLINT NOT NULL DEFAULT 12 CHECK(energy BETWEEN 0 AND 12),
  energy_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  mine_ready_at TIMESTAMPTZ,
  last_daily_claim DATE,
  wins INTEGER NOT NULL DEFAULT 0 CHECK(wins >= 0),
  upgrades INTEGER NOT NULL DEFAULT 0 CHECK(upgrades >= 0),
  chapter SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS player_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS player_sessions_player_idx ON player_sessions(player_id);
CREATE TABLE IF NOT EXISTS player_materials (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  material_code TEXT NOT NULL CHECK(material_code IN ('ore','crystal','herb','bone')),
  quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
  PRIMARY KEY(player_id,material_code)
);
CREATE TABLE IF NOT EXISTS item_catalog (
  code TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slot TEXT NOT NULL CHECK(slot IN ('weapon','helmet','shield','boots','gloves','amulet','ring')),
  price INTEGER NOT NULL CHECK(price >= 0),
  power_bonus INTEGER NOT NULL DEFAULT 0 CHECK(power_bonus >= 0),
  icon_path TEXT NOT NULL,
  rarity TEXT NOT NULL DEFAULT 'common'
);
CREATE TABLE IF NOT EXISTS player_inventory (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_code TEXT NOT NULL REFERENCES item_catalog(code),
  equipped BOOLEAN NOT NULL DEFAULT FALSE,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS player_inventory_player_idx ON player_inventory(player_id);
CREATE TABLE IF NOT EXISTS player_quests (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  quest_code TEXT NOT NULL CHECK(quest_code IN ('arena','mine','hunt')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK(progress >= 0),
  claimed_on DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(player_id,quest_code)
);
CREATE TABLE IF NOT EXISTS battle_records (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  battle_type TEXT NOT NULL,
  opponent_code TEXT NOT NULL,
  won BOOLEAN NOT NULL,
  silver_reward INTEGER NOT NULL DEFAULT 0,
  experience_reward INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS battle_records_player_idx ON battle_records(player_id,created_at DESC);
INSERT INTO item_catalog(code,title,slot,price,power_bonus,icon_path,rarity) VALUES
 ('watcher_helm','Шлем дозорного','helmet',450,18,'equipment/EnclosedHelmet','common'),
 ('mercenary_blade','Клинок наёмника','weapon',620,24,'equipment/Broadsword','uncommon'),
 ('bastion_shield','Щит бастиона','shield',540,20,'equipment/RoundShield','common'),
 ('heavy_boots','Тяжёлые сапоги','boots',390,12,'equipment/HeavyBoots','common'),
 ('bone_gauntlets','Костяные перчатки','gloves',420,14,'equipment/BoneScaleGauntlets','uncommon'),
 ('blood_ring','Кольцо крови','ring',700,22,'equipment/GemstoneRing','rare')
ON CONFLICT(code) DO NOTHING;
COMMIT;
