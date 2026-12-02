/**
 * Seed data for Mobile Card Manager
 * Populates local storage if no custom Google Apps Script backend is set
 */

export const INITIAL_BOXES = [
  {
    box_id: 'BOX_001',
    box_number: 'BOX001',
    description: 'Top shelf, rack A - Realme & Oppo 6.5" series',
    created_at: new Date('2026-01-10T10:00:00Z').toISOString(),
    updated_at: new Date('2026-01-10T10:00:00Z').toISOString()
  },
  {
    box_id: 'BOX_002',
    box_number: 'BOX002',
    description: 'Middle shelf, rack A - Samsung Galaxy A & M series',
    created_at: new Date('2026-01-12T11:30:00Z').toISOString(),
    updated_at: new Date('2026-01-12T11:30:00Z').toISOString()
  },
  {
    box_id: 'BOX_003',
    box_number: 'BOX003',
    description: 'Right counter - Apple iPhone 13, 14 & 15 family',
    created_at: new Date('2026-01-15T09:15:00Z').toISOString(),
    updated_at: new Date('2026-01-15T09:15:00Z').toISOString()
  },
  {
    box_id: 'BOX_004',
    box_number: 'BOX004',
    description: 'Lower drawer - Xiaomi & Redmi Note 6.67" series',
    created_at: new Date('2026-01-18T14:45:00Z').toISOString(),
    updated_at: new Date('2026-01-18T14:45:00Z').toISOString()
  },
  {
    box_id: 'BOX_005',
    box_number: 'BOX005',
    description: 'Front display box - Vivo Y & V curved glass series',
    created_at: new Date('2026-01-20T16:20:00Z').toISOString(),
    updated_at: new Date('2026-01-20T16:20:00Z').toISOString()
  }
];

export const INITIAL_MODELS = [
  // Realme 6.5" / 6.52" family
  { model_id: 'MDL_001', brand: 'Realme', model_name: '5', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_002', brand: 'Realme', model_name: '5s', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_003', brand: 'Realme', model_name: '5i', display_size_inches: 6.52, display_size_cm: 16.56 },
  { model_id: 'MDL_004', brand: 'Realme', model_name: '6i', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_005', brand: 'Realme', model_name: '9i 5G', display_size_inches: 6.6, display_size_cm: 16.76 },
  { model_id: 'MDL_006', brand: 'Realme', model_name: 'C11', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_007', brand: 'Realme', model_name: 'C12', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_008', brand: 'Realme', model_name: 'C15', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_009', brand: 'Realme', model_name: 'C20A', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_010', brand: 'Realme', model_name: 'C21Y', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_011', brand: 'Realme', model_name: 'C25', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_012', brand: 'Realme', model_name: 'C30', display_size_inches: 6.5, display_size_cm: 16.51 },

  // Samsung
  { model_id: 'MDL_013', brand: 'Samsung', model_name: 'Galaxy A15 5G', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_014', brand: 'Samsung', model_name: 'Galaxy A24', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_015', brand: 'Samsung', model_name: 'Galaxy A25', display_size_inches: 6.5, display_size_cm: 16.51 },
  { model_id: 'MDL_016', brand: 'Samsung', model_name: 'Galaxy A54', display_size_inches: 6.4, display_size_cm: 16.26 },
  { model_id: 'MDL_017', brand: 'Samsung', model_name: 'Galaxy S23 Ultra', display_size_inches: 6.8, display_size_cm: 17.27 },

  // Apple
  { model_id: 'MDL_018', brand: 'Apple', model_name: 'iPhone 13', display_size_inches: 6.1, display_size_cm: 15.49 },
  { model_id: 'MDL_019', brand: 'Apple', model_name: 'iPhone 13 Pro', display_size_inches: 6.1, display_size_cm: 15.49 },
  { model_id: 'MDL_020', brand: 'Apple', model_name: 'iPhone 14', display_size_inches: 6.1, display_size_cm: 15.49 },
  { model_id: 'MDL_021', brand: 'Apple', model_name: 'iPhone 14 Pro', display_size_inches: 6.12, display_size_cm: 15.54 },
  { model_id: 'MDL_022', brand: 'Apple', model_name: 'iPhone 15 Pro Max', display_size_inches: 6.7, display_size_cm: 17.02 },

  // Xiaomi & Redmi
  { model_id: 'MDL_023', brand: 'Redmi', model_name: 'Note 12 4G', display_size_inches: 6.67, display_size_cm: 16.94 },
  { model_id: 'MDL_024', brand: 'Redmi', model_name: 'Note 12 Pro 5G', display_size_inches: 6.67, display_size_cm: 16.94 },
  { model_id: 'MDL_025', brand: 'Redmi', model_name: 'Note 13 Pro', display_size_inches: 6.67, display_size_cm: 16.94 },

  // Models without display size (as per requirements: optional display size!)
  { model_id: 'MDL_026', brand: 'Vivo', model_name: 'Y200e 5G', display_size_inches: null, display_size_cm: null },
  { model_id: 'MDL_027', brand: 'Oppo', model_name: 'Reno 11 Pro', display_size_inches: 6.7, display_size_cm: 17.02 }
];

export const INITIAL_CARDS = [
  {
    card_id: 'CRD_001',
    card_name: '11D Super Glass - Realme 5 / C Series',
    box_id: 'BOX_001',
    card_image_url: 'https://images.unsplash.com/photo-1591337676887-a217a6970a8a?auto=format&fit=crop&w=600&q=80',
    description: 'Black border edge-to-edge tempered glass packaging for Realme 5 and C series 6.5 inch displays',
    created_at: new Date('2026-01-10T12:00:00Z').toISOString(),
    updated_at: new Date('2026-01-10T12:00:00Z').toISOString()
  },
  {
    card_id: 'CRD_002',
    card_name: 'Privacy Anti-Spy Glass - Galaxy A15/A24/A25',
    box_id: 'BOX_002',
    card_image_url: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=600&q=80',
    description: '28 degree anti-peep privacy glass card for Samsung Galaxy 6.5 inch phones',
    created_at: new Date('2026-01-12T14:30:00Z').toISOString(),
    updated_at: new Date('2026-01-12T14:30:00Z').toISOString()
  },
  {
    card_id: 'CRD_003',
    card_name: '21D Diamond Edge - iPhone 13 / 13 Pro / 14',
    box_id: 'BOX_003',
    card_image_url: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=600&q=80',
    description: 'Universal notch cutout 6.1" tempered glass for iPhone 13, 13 Pro, and 14 base models',
    created_at: new Date('2026-01-15T11:00:00Z').toISOString(),
    updated_at: new Date('2026-01-15T11:00:00Z').toISOString()
  },
  {
    card_id: 'CRD_004',
    card_name: '9H Matte Gaming Protector - Redmi Note 12/13',
    box_id: 'BOX_004',
    card_image_url: 'https://images.unsplash.com/photo-1585060544812-6b45742d762f?auto=format&fit=crop&w=600&q=80',
    description: 'Smooth matte anti-fingerprint coating designed for Redmi 6.67 inch flat OLED screens',
    created_at: new Date('2026-01-18T16:00:00Z').toISOString(),
    updated_at: new Date('2026-01-18T16:00:00Z').toISOString()
  },
  {
    card_id: 'CRD_005',
    card_name: 'Clear HD Tempered - Realme C Series Economy',
    box_id: 'BOX_001',
    card_image_url: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=600&q=80',
    description: 'Budget standard transparent glass without black borders for Realme C11, C12, C15, C20A, C21Y',
    created_at: new Date('2026-01-19T09:30:00Z').toISOString(),
    updated_at: new Date('2026-01-19T09:30:00Z').toISOString()
  }
];

export const INITIAL_COMPATIBILITIES = [
  // Card 1: 11D Super Glass - Realme 5 / C Series
  { compatibility_id: 'CMP_001', card_id: 'CRD_001', model_id: 'MDL_001' }, // Realme 5
  { compatibility_id: 'CMP_002', card_id: 'CRD_001', model_id: 'MDL_002' }, // Realme 5s
  { compatibility_id: 'CMP_003', card_id: 'CRD_001', model_id: 'MDL_003' }, // Realme 5i
  { compatibility_id: 'CMP_004', card_id: 'CRD_001', model_id: 'MDL_004' }, // Realme 6i
  { compatibility_id: 'CMP_005', card_id: 'CRD_001', model_id: 'MDL_006' }, // Realme C11
  { compatibility_id: 'CMP_006', card_id: 'CRD_001', model_id: 'MDL_007' }, // Realme C12
  { compatibility_id: 'CMP_007', card_id: 'CRD_001', model_id: 'MDL_008' }, // Realme C15
  { compatibility_id: 'CMP_008', card_id: 'CRD_001', model_id: 'MDL_009' }, // Realme C20A
  { compatibility_id: 'CMP_009', card_id: 'CRD_001', model_id: 'MDL_010' }, // Realme C21Y
  { compatibility_id: 'CMP_010', card_id: 'CRD_001', model_id: 'MDL_011' }, // Realme C25
  { compatibility_id: 'CMP_011', card_id: 'CRD_001', model_id: 'MDL_012' }, // Realme C30

  // Card 2: Samsung Galaxy A15/A24/A25
  { compatibility_id: 'CMP_012', card_id: 'CRD_002', model_id: 'MDL_013' }, // A15
  { compatibility_id: 'CMP_013', card_id: 'CRD_002', model_id: 'MDL_014' }, // A24
  { compatibility_id: 'CMP_014', card_id: 'CRD_002', model_id: 'MDL_015' }, // A25

  // Card 3: iPhone 13 / 13 Pro / 14
  { compatibility_id: 'CMP_015', card_id: 'CRD_003', model_id: 'MDL_018' }, // iPhone 13
  { compatibility_id: 'CMP_016', card_id: 'CRD_003', model_id: 'MDL_019' }, // iPhone 13 Pro
  { compatibility_id: 'CMP_017', card_id: 'CRD_003', model_id: 'MDL_020' }, // iPhone 14

  // Card 4: Redmi Note 12 / 13
  { compatibility_id: 'CMP_018', card_id: 'CRD_004', model_id: 'MDL_023' }, // Note 12 4G
  { compatibility_id: 'CMP_019', card_id: 'CRD_004', model_id: 'MDL_024' }, // Note 12 Pro 5G
  { compatibility_id: 'CMP_020', card_id: 'CRD_004', model_id: 'MDL_025' }, // Note 13 Pro

  // Card 5: Clear HD - Realme C Series (Demonstrates multi-card support for same models!)
  { compatibility_id: 'CMP_021', card_id: 'CRD_005', model_id: 'MDL_006' }, // Realme C11
  { compatibility_id: 'CMP_022', card_id: 'CRD_005', model_id: 'MDL_007' }, // Realme C12
  { compatibility_id: 'CMP_023', card_id: 'CRD_005', model_id: 'MDL_008' }, // Realme C15
  { compatibility_id: 'CMP_024', card_id: 'CRD_005', model_id: 'MDL_009' }, // Realme C20A
  { compatibility_id: 'CMP_025', card_id: 'CRD_005', model_id: 'MDL_010' }  // Realme C21Y
];
