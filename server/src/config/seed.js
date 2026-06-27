require('dotenv').config();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('./database');

async function seed() {
  console.log('🌱 Seeding Nyumba v2...\n');

  // Admin — Okuku Brian Okoth
  const adminId = uuidv4();
  const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'NyumbaAdmin2024!', 12);
  await query(`
    INSERT INTO users (id, phone, email, full_name, role, password_hash, phone_verified, email_verified, kyc_status)
    VALUES ($1,$2,$3,$4,'admin',$5,TRUE,TRUE,'verified')
    ON CONFLICT (phone) DO UPDATE SET email=EXCLUDED.email, password_hash=EXCLUDED.password_hash
  `, [adminId, process.env.ADMIN_PHONE || '+254700000000', 'okukubrian743@gmail.com', 'Okuku Brian Okoth', adminHash]);
  console.log('✅ Admin: okukubrian743@gmail.com / NyumbaAdmin2024!');

  // Landlords
  const landlordData = [
    { name:'James Mwangi Njoroge', phone:'+254701000001', email:'james@nyumba.test' },
    { name:'Grace Wambui Kariuki', phone:'+254701000002', email:'grace@nyumba.test' },
    { name:'Peter Ochieng Otieno', phone:'+254701000003', email:'peter@nyumba.test' },
  ];
  const landlordIds = [];
  for (const l of landlordData) {
    const id = uuidv4();
    const hash = await bcrypt.hash('Landlord123!', 12);
    await query(`
      INSERT INTO users (id, phone, email, full_name, role, password_hash, phone_verified, kyc_status)
      VALUES ($1,$2,$3,$4,'landlord',$5,TRUE,'verified') ON CONFLICT (phone) DO NOTHING
    `, [id, l.phone, l.email, l.name, hash]);
    await query(`INSERT INTO landlord_profiles (user_id, mpesa_phone) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, l.phone]);
    landlordIds.push(id);
  }
  console.log('✅ Landlords seeded');

  // Tenants
  for (let i = 1; i <= 4; i++) {
    const hash = await bcrypt.hash('Tenant123!', 12);
    await query(`
      INSERT INTO users (phone, full_name, role, password_hash, phone_verified, kyc_status)
      VALUES ($1,$2,'tenant',$3,TRUE,'verified') ON CONFLICT (phone) DO NOTHING
    `, [`+25470200000${i}`, `Test Tenant ${i}`, hash]);
  }
  console.log('✅ Tenants seeded');

  // Properties
  const properties = [
    { li:0, title:'Skyline Heights — Modern 2-Bedroom', type:'2_bedroom', neighborhood:'Westlands',
      address:'Skyline Heights, Ring Road, Westlands', lat:-1.2674, lng:36.8061,
      rent:28000, deposit:28000, beds:2, baths:2, size:68,
      desc:'Beautifully finished 2-bedroom on the 5th floor. En-suite master, balcony with city views, dedicated parking. Water & security included.',
      amenities:['24hr Water','Parking','En-suite','Balcony','Security','Lift'] },
    { li:1, title:'Garden View Bedsitter — Roysambu', type:'bedsitter', neighborhood:'Roysambu',
      address:'Garden View Apts, Kamiti Road, Roysambu', lat:-1.2101, lng:36.8785,
      rent:9500, deposit:9500, beds:0, baths:1, size:25,
      desc:'Cosy ground-floor bedsitter in a quiet gated compound. Tiled floors, fitted kitchen, borehole water. Pet-friendly, 10 min from TRM.',
      amenities:['Borehole Water','Gated','CCTV','Pet Friendly','Tiled'] },
    { li:2, title:'Executive Studio — Kilimani', type:'studio', neighborhood:'Kilimani',
      address:'The Elms Residences, Elgeyo Marakwet Rd, Kilimani', lat:-1.2921, lng:36.7871,
      rent:45000, deposit:45000, beds:1, baths:1, size:52,
      desc:'Premium serviced studio with fibre Wi-Fi, gym, rooftop terrace, 24/7 concierge. Ideal for professionals.',
      amenities:['Fibre Wi-Fi','Gym','Rooftop','Concierge','Parking','CCTV'] },
    { li:0, title:'Peaceful Karen Bungalow — 3 Beds', type:'3_bedroom', neighborhood:'Karen',
      address:'Karen Plains Estate, Karen Road, Karen', lat:-1.3491, lng:36.7108,
      rent:78000, deposit:78000, beds:3, baths:2, size:140,
      desc:'Charming standalone bungalow. Large garden, 2 parking bays, DSQ. 5 min to Karen shopping centre.',
      amenities:['Garden','Parking x2','Pet Friendly','Borehole','DSQ','Alarm'] },
    { li:1, title:'Modern 1-Bedroom — Kasarani', type:'1_bedroom', neighborhood:'Kasarani',
      address:'Greenfield Apts, Kasarani-Mwiki Rd, Kasarani', lat:-1.2197, lng:36.9020,
      rent:14000, deposit:14000, beds:1, baths:1, size:40,
      desc:'Neat 2nd-floor 1-bedroom. Tiled, tap water, prepaid electricity. 5 min from Kasarani Aquatic Centre.',
      amenities:['Tap Water','Prepaid','Gated','Tiled'] },
    { li:2, title:'Spacious 2-Bed + DSQ — Embakasi', type:'2_bedroom', neighborhood:'Embakasi',
      address:'Embakasi Heights, Airport North Rd, Embakasi', lat:-1.3212, lng:36.9031,
      rent:22000, deposit:22000, beds:2, baths:2, size:85,
      desc:'Ground-floor 2-bed + DSQ. Perfect for families. Borehole water, parking, easy access to JKIA.',
      amenities:['DSQ','Borehole','Parking','Gated','CCTV'] },
  ];

  for (const p of properties) {
    const lid = landlordIds[p.li] || landlordIds[0];
    await query(`
      INSERT INTO properties (
        landlord_id, title, description, property_type,
        address, neighborhood, city, latitude, longitude,
        rent_amount, deposit_amount, bedrooms, bathrooms, size_sqm,
        amenities, status, verified, verified_at, verified_by,
        view_count, enquiry_count
      ) VALUES ($1,$2,$3,$4,$5,$6,'Nairobi',$7,$8,$9,$10,$11,$12,$13,$14,
        'active',TRUE,NOW(),$15,$16,$17)
    `, [lid, p.title, p.desc, p.type, p.address, p.neighborhood,
        p.lat, p.lng, p.rent, p.deposit, p.beds, p.baths, p.size,
        JSON.stringify(p.amenities), adminId,
        Math.floor(Math.random()*200)+20, Math.floor(Math.random()*30)+2]);
  }
  console.log('✅ Properties seeded');

  console.log('\n─────────────────────────────────');
  console.log('Admin → phone: +254700000000');
  console.log('         pass: NyumbaAdmin2024!');
  console.log('─────────────────────────────────\n');
  process.exit(0);
}

seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });
