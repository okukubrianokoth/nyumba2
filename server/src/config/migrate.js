require('dotenv').config();
const { query } = require('./database');

async function migrate() {
  console.log('🚀 Running Nyumba v2 migration...\n');

  await query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

  // Enums
  const enums = [
    [`CREATE TYPE user_role AS ENUM ('tenant','landlord','admin')`, 'user_role'],
    [`CREATE TYPE kyc_status AS ENUM ('pending','under_review','verified','rejected','suspended')`, 'kyc_status'],
    [`CREATE TYPE property_type AS ENUM ('bedsitter','studio','1_bedroom','2_bedroom','3_bedroom','4_bedroom_plus','townhouse','bungalow')`, 'property_type'],
    [`CREATE TYPE listing_status AS ENUM ('draft','pending_review','active','rented','deactivated','flagged')`, 'listing_status'],
    [`CREATE TYPE agreement_status AS ENUM ('draft','sent','viewed','signed_tenant','signed_both','rejected','expired')`, 'agreement_status'],
  ];

  for (const [sql, name] of enums) {
    await query(`DO $$ BEGIN ${sql}; EXCEPTION WHEN duplicate_object THEN NULL; END $$`);
  }
  console.log('✅ Enums');

  // Users
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      phone           VARCHAR(20) UNIQUE NOT NULL,
      email           VARCHAR(255) UNIQUE,
      full_name       VARCHAR(255) NOT NULL,
      role            user_role NOT NULL DEFAULT 'tenant',
      password_hash   VARCHAR(255),
      avatar_url      VARCHAR(500),
      bio             TEXT,
      phone_verified  BOOLEAN DEFAULT FALSE,
      email_verified  BOOLEAN DEFAULT FALSE,
      kyc_status      kyc_status DEFAULT 'pending',
      kyc_reviewed_at TIMESTAMP,
      kyc_reviewed_by UUID,
      kyc_rejection_reason TEXT,
      national_id_number   VARCHAR(30),
      national_id_doc_url  VARCHAR(500),
      ownership_doc_url    VARCHAR(500),
      ownership_doc_type   VARCHAR(50),
      preferred_areas TEXT[],
      is_active       BOOLEAN DEFAULT TRUE,
      is_banned       BOOLEAN DEFAULT FALSE,
      ban_reason      TEXT,
      last_login_at   TIMESTAMP,
      created_at      TIMESTAMP DEFAULT NOW(),
      updated_at      TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('✅ users');

  // Refresh tokens
  await query(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token      VARCHAR(600) UNIQUE NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      revoked    BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // OTPs
  await query(`
    CREATE TABLE IF NOT EXISTS otps (
      id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      phone      VARCHAR(20) NOT NULL,
      code       VARCHAR(6) NOT NULL,
      purpose    VARCHAR(40) NOT NULL DEFAULT 'phone_verification',
      expires_at TIMESTAMP NOT NULL,
      used       BOOLEAN DEFAULT FALSE,
      attempts   SMALLINT DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('✅ auth tables');

  // Landlord profiles
  await query(`
    CREATE TABLE IF NOT EXISTS landlord_profiles (
      id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id          UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mpesa_phone      VARCHAR(20),
      business_name    VARCHAR(255),
      avg_rating       DECIMAL(3,2) DEFAULT 0,
      total_reviews    INT DEFAULT 0,
      response_rate    DECIMAL(5,2) DEFAULT 0,
      properties_count INT DEFAULT 0,
      created_at       TIMESTAMP DEFAULT NOW(),
      updated_at       TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('✅ landlord_profiles');

  // Properties
  await query(`
    CREATE TABLE IF NOT EXISTS properties (
      id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      landlord_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title            VARCHAR(300) NOT NULL,
      description      TEXT,
      property_type    property_type NOT NULL,
      address          VARCHAR(500) NOT NULL,
      neighborhood     VARCHAR(120) NOT NULL,
      city             VARCHAR(100) DEFAULT 'Nairobi',
      county           VARCHAR(100) DEFAULT 'Nairobi',
      latitude         DECIMAL(10,8),
      longitude        DECIMAL(11,8),
      rent_amount      DECIMAL(10,2) NOT NULL,
      deposit_amount   DECIMAL(10,2),
      water_included   BOOLEAN DEFAULT FALSE,
      electricity_type VARCHAR(30) DEFAULT 'prepaid',
      bedrooms         SMALLINT DEFAULT 0,
      bathrooms        SMALLINT DEFAULT 1,
      floor_number     SMALLINT,
      total_floors     SMALLINT,
      size_sqm         DECIMAL(8,2),
      furnished        BOOLEAN DEFAULT FALSE,
      amenities        JSONB DEFAULT '[]',
      cover_image_url  VARCHAR(500),
      images           JSONB DEFAULT '[]',
      video_url        VARCHAR(500),
      available_from   DATE,
      min_stay_months  SMALLINT DEFAULT 6,
      status           listing_status DEFAULT 'draft',
      verified         BOOLEAN DEFAULT FALSE,
      verified_at      TIMESTAMP,
      verified_by      UUID REFERENCES users(id),
      rejection_reason TEXT,
      admin_notes      TEXT,
      view_count       INT DEFAULT 0,
      enquiry_count    INT DEFAULT 0,
      save_count       INT DEFAULT 0,
      flag_count       INT DEFAULT 0,
      created_at       TIMESTAMP DEFAULT NOW(),
      updated_at       TIMESTAMP DEFAULT NOW()
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_props_neighborhood ON properties(neighborhood)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_props_status ON properties(status)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_props_landlord ON properties(landlord_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_props_rent ON properties(rent_amount)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_props_type ON properties(property_type)`);
  console.log('✅ properties');

  // Saved properties
  await query(`
    CREATE TABLE IF NOT EXISTS saved_properties (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      created_at  TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, property_id)
    )
  `);

  // Property flags
  await query(`
    CREATE TABLE IF NOT EXISTS property_flags (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason      VARCHAR(120) NOT NULL,
      description TEXT,
      resolved    BOOLEAN DEFAULT FALSE,
      resolved_by UUID REFERENCES users(id),
      resolved_at TIMESTAMP,
      created_at  TIMESTAMP DEFAULT NOW(),
      UNIQUE(property_id, user_id)
    )
  `);
  console.log('✅ saved_properties, property_flags');

  // Conversations & Messages
  await query(`
    CREATE TABLE IF NOT EXISTS conversations (
      id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      property_id     UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      tenant_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      landlord_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      last_message    TEXT,
      last_message_at TIMESTAMP,
      is_archived     BOOLEAN DEFAULT FALSE,
      created_at      TIMESTAMP DEFAULT NOW(),
      UNIQUE(property_id, tenant_id)
    )
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS messages (
      id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body            TEXT NOT NULL,
      status          VARCHAR(20) DEFAULT 'sent',
      created_at      TIMESTAMP DEFAULT NOW()
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id)`);
  console.log('✅ conversations, messages');

  // Viewing requests
  await query(`
    CREATE TABLE IF NOT EXISTS viewing_requests (
      id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      property_id    UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      tenant_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      landlord_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      preferred_date DATE NOT NULL,
      preferred_time TIME,
      status         VARCHAR(20) DEFAULT 'pending',
      notes          TEXT,
      confirmed_at   TIMESTAMP,
      cancelled_at   TIMESTAMP,
      cancel_reason  TEXT,
      created_at     TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('✅ viewing_requests');

  // Tenancy agreements
  await query(`
    CREATE TABLE IF NOT EXISTS agreements (
      id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      property_id      UUID NOT NULL REFERENCES properties(id),
      tenant_id        UUID NOT NULL REFERENCES users(id),
      landlord_id      UUID NOT NULL REFERENCES users(id),
      conversation_id  UUID REFERENCES conversations(id),
      title            VARCHAR(300) NOT NULL,
      terms            TEXT NOT NULL,
      rent_amount      DECIMAL(10,2) NOT NULL,
      deposit_amount   DECIMAL(10,2),
      start_date       DATE NOT NULL,
      end_date         DATE,
      duration_months  SMALLINT,
      status           agreement_status DEFAULT 'draft',
      tenant_signed_at  TIMESTAMP,
      landlord_signed_at TIMESTAMP,
      tenant_signature  TEXT,
      landlord_signature TEXT,
      rejected_by      UUID REFERENCES users(id),
      rejected_reason  TEXT,
      expires_at       TIMESTAMP,
      pdf_url          VARCHAR(500),
      created_at       TIMESTAMP DEFAULT NOW(),
      updated_at       TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('✅ agreements');

  // Reviews
  await query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      landlord_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tenant_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating      SMALLINT NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment     TEXT,
      created_at  TIMESTAMP DEFAULT NOW(),
      UNIQUE(property_id, tenant_id)
    )
  `);

  // Notifications
  await query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title      VARCHAR(255) NOT NULL,
      body       TEXT NOT NULL,
      type       VARCHAR(50) NOT NULL,
      data       JSONB DEFAULT '{}',
      read       BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_notifs_user ON notifications(user_id)`);

  // Audit log
  await query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id     UUID REFERENCES users(id),
      action      VARCHAR(100) NOT NULL,
      entity_type VARCHAR(50),
      entity_id   UUID,
      ip_address  VARCHAR(45),
      metadata    JSONB DEFAULT '{}',
      created_at  TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log('✅ reviews, notifications, audit_logs');

  // updated_at trigger
  await query(`
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql
  `);
  for (const t of ['users','properties','landlord_profiles','agreements']) {
    await query(`
      DROP TRIGGER IF EXISTS trg_${t}_updated_at ON ${t};
      CREATE TRIGGER trg_${t}_updated_at
        BEFORE UPDATE ON ${t} FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  // Auto-flag trigger: 3 unresolved flags → flagged status
  await query(`
    CREATE OR REPLACE FUNCTION auto_flag_property()
    RETURNS TRIGGER AS $$
    BEGIN
      IF (SELECT COUNT(*) FROM property_flags WHERE property_id = NEW.property_id AND resolved = FALSE) >= 3 THEN
        UPDATE properties SET status = 'flagged' WHERE id = NEW.property_id;
      END IF;
      RETURN NEW;
    END; $$ LANGUAGE plpgsql
  `);
  await query(`
    DROP TRIGGER IF EXISTS trg_auto_flag ON property_flags;
    CREATE TRIGGER trg_auto_flag AFTER INSERT ON property_flags
      FOR EACH ROW EXECUTE FUNCTION auto_flag_property()
  `);

  console.log('\n🎉 Migration complete!\n');
  process.exit(0);
}

migrate().catch(err => { console.error('Migration failed:', err); process.exit(1); });
