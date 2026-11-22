// src/modules/integrations/referenceData.js

export const ICD10_CATALOG = [
  { code: 'J06.9', display: 'Acute upper respiratory infection, unspecified', indonesian: 'Infeksi Saluran Pernapasan Atas (ISPA)' },
  { code: 'J00', display: 'Acute nasopharyngitis [common cold]', indonesian: 'Nasofaringitis Akut (Pilek / Flu Biasa)' },
  { code: 'J02.9', display: 'Acute pharyngitis, unspecified', indonesian: 'Faringitis Akut (Radang Tenggorokan)' },
  { code: 'J03.9', display: 'Acute tonsillitis, unspecified', indonesian: 'Tonsilitis Akut (Radang Amandel)' },
  { code: 'J20.9', display: 'Acute bronchitis, unspecified', indonesian: 'Bronkitis Akut' },
  { code: 'J45.9', display: 'Asthma, unspecified', indonesian: 'Asma Bronkial' },
  { code: 'J30.4', display: 'Allergic rhinitis, unspecified', indonesian: 'Rinitis Alergi' },
  { code: 'J18.9', display: 'Pneumonia, unspecified', indonesian: 'Pneumonia' },
  { code: 'I10', display: 'Essential (primary) hypertension', indonesian: 'Hipertensi Esensial (Tekanan Darah Tinggi)' },
  { code: 'I11.9', display: 'Hypertensive heart disease without heart failure', indonesian: 'Penyakit Jantung Hipertensi' },
  { code: 'E11.9', display: 'Type 2 diabetes mellitus without complications', indonesian: 'Diabetes Melitus Tipe 2' },
  { code: 'E78.0', display: 'Pure hypercholesterolaemia', indonesian: 'Hiperkolesterolemia (Kolesterol Tinggi)' },
  { code: 'E79.0', display: 'Hyperuricaemia without signs of inflammatory arthritis', indonesian: 'Hiperurisemia (Asam Urat Tinggi)' },
  { code: 'K29.7', display: 'Gastritis, unspecified', indonesian: 'Gastritis (Maag)' },
  { code: 'K29.1', display: 'Other acute gastritis', indonesian: 'Gastritis Akut' },
  { code: 'K21.9', display: 'Gastro-oesophageal reflux disease without oesophagitis', indonesian: 'GERD (Asam Lambung Naik)' },
  { code: 'K30', display: 'Functional dyspepsia', indonesian: 'Dispepsia Fungsional' },
  { code: 'A09', display: 'Other gastroenteritis and colitis of infectious and unspecified origin', indonesian: 'Diare / Gastroenteritis Akut' },
  { code: 'A01.0', display: 'Typhoid fever', indonesian: 'Demam Tifoid (Tipes)' },
  { code: 'A90', display: 'Dengue fever [classical dengue]', indonesian: 'Demam Dengue' },
  { code: 'A91', display: 'Dengue haemorrhagic fever', indonesian: 'Demam Berdarah Dengue (DBD)' },
  { code: 'R50.9', display: 'Fever, unspecified', indonesian: 'Demam Tanpa Spesifikasi' },
  { code: 'R51', display: 'Headache', indonesian: 'Sakit Kepala (Sefalgia)' },
  { code: 'G43.9', display: 'Migraine, unspecified', indonesian: 'Migrain' },
  { code: 'G44.2', display: 'Tension-type headache', indonesian: 'Sakit Kepala Tegang (Tension Headache)' },
  { code: 'H81.1', display: 'Benign paroxysmal vertigo', indonesian: 'Vertigo Perifer (BPPV)' },
  { code: 'R42', display: 'Dizziness and giddiness', indonesian: 'Pusing Berputar / Kliyengan' },
  { code: 'L23.9', display: 'Allergic contact dermatitis, unspecified cause', indonesian: 'Dermatitis Kontak Alergi' },
  { code: 'L20.9', display: 'Atopic dermatitis, unspecified', indonesian: 'Dermatitis Atopik (Eksim)' },
  { code: 'L50.9', display: 'Urticaria, unspecified', indonesian: 'Urtikaria (Biduran)' },
  { code: 'B35.9', display: 'Dermatophytosis, unspecified', indonesian: 'Infeksi Jamur Kulit (Kurap / Tinea)' },
  { code: 'B86', display: 'Scabies', indonesian: 'Skabies (Kudis)' },
  { code: 'H10.9', display: 'Conjunctivitis, unspecified', indonesian: 'Konjungtivitis (Mata Merah)' },
  { code: 'H66.9', display: 'Otitis media, unspecified', indonesian: 'Otitis Media (Infeksi Telinga Tengah)' },
  { code: 'H60.9', display: 'Otitis externa, unspecified', indonesian: 'Otitis Eksterna (Infeksi Telinga Luar)' },
  { code: 'N39.0', display: 'Urinary tract infection, site not specified', indonesian: 'Infeksi Saluran Kemih (ISK)' },
  { code: 'M79.1', display: 'Myalgia', indonesian: 'Mialgia (Nyeri Otot)' },
  { code: 'M54.5', display: 'Low back pain', indonesian: 'Nyeri Punggung Bawah (LBP)' },
  { code: 'M17.9', display: 'Gonarthrosis, unspecified', indonesian: 'Osteoarthritis Lutut' },
  { code: 'M10.9', display: 'Gout, unspecified', indonesian: 'Artritis Gout (Asam Urat Sendi)' },
  { code: 'K02.9', display: 'Dental caries, unspecified', indonesian: 'Karies Gigi (Gigi Berlubang)' },
  { code: 'K04.7', display: 'Periapical abscess without sinus', indonesian: 'Abses Gigi' },
  { code: 'K05.0', display: 'Acute gingivitis', indonesian: 'Gingivitis Akut (Radang Gusi)' },
  { code: 'K12.0', display: 'Recurrent oral aphthae', indonesian: 'Stomatitis Aftosa (Sariawan)' },
  { code: 'D50.9', display: 'Iron deficiency anaemia, unspecified', indonesian: 'Anemia Defisiensi Besi' },
  { code: 'B01.9', display: 'Varicella without complication', indonesian: 'Varisela (Cacar Air)' },
  { code: 'B02.9', display: 'Zoster without complication', indonesian: 'Herpes Zoster (Dompo)' },
  { code: 'A15.0', display: 'Tuberculosis of lung, confirmed by sputum microscopy', indonesian: 'Tuberkulosis Paru (TB Paru)' },
  { code: 'R05', display: 'Cough', indonesian: 'Batuk' },
  { code: 'R11', display: 'Nausea and vomiting', indonesian: 'Mual dan Muntah' },
  { code: 'Z00.0', display: 'General medical examination', indonesian: 'Pemeriksaan Kesehatan Umum / Medical Check-Up' },
  { code: 'Z34.9', display: 'Supervision of normal pregnancy, unspecified', indonesian: 'Pemeriksaan Kehamilan Normal (ANC)' },
];

export const KFA_CATALOG = [
  { code: '92000241', display: 'Paracetamol 500 mg Tablet', genericName: 'Paracetamol', unit: 'tablet' },
  { code: '92000315', display: 'Ibuprofen 400 mg Tablet', genericName: 'Ibuprofen', unit: 'tablet' },
  { code: '92000412', display: 'Amoxicillin 500 mg Kapsul', genericName: 'Amoxicillin', unit: 'kapsul' },
  { code: '92000489', display: 'Ciprofloxacin 500 mg Tablet', genericName: 'Ciprofloxacin', unit: 'tablet' },
  { code: '92000501', display: 'Antasida DOEN Tablet Kunyah', genericName: 'Aluminium Hidroksida + Magnesium Hidroksida', unit: 'tablet' },
  { code: '92000530', display: 'Omeprazole 20 mg Kapsul Lepas Tunda', genericName: 'Omeprazole', unit: 'kapsul' },
  { code: '92000605', display: 'Asam Askorbat (Vitamin C) 500 mg Tablet', genericName: 'Asam Askorbat', unit: 'tablet' },
  { code: '92000622', display: 'Vitamin B Kompleks Tablet', genericName: 'Vitamin B1 + B6 + B12', unit: 'tablet' },
  { code: '92000711', display: 'Cetirizine HCl 10 mg Tablet', genericName: 'Cetirizine HCl', unit: 'tablet' },
  { code: '92000734', display: 'Loratadine 10 mg Tablet', genericName: 'Loratadine', unit: 'tablet' },
  { code: '92000801', display: 'Amlodipine 5 mg Tablet', genericName: 'Amlodipine Besilate', unit: 'tablet' },
  { code: '92000802', display: 'Amlodipine 10 mg Tablet', genericName: 'Amlodipine Besilate', unit: 'tablet' },
  { code: '92000815', display: 'Captopril 25 mg Tablet', genericName: 'Captopril', unit: 'tablet' },
  { code: '92000830', display: 'Metformin HCl 500 mg Tablet', genericName: 'Metformin HCl', unit: 'tablet' },
  { code: '92000845', display: 'Glimepiride 2 mg Tablet', genericName: 'Glimepiride', unit: 'tablet' },
  { code: '92000860', display: 'Simvastatin 10 mg Tablet', genericName: 'Simvastatin', unit: 'tablet' },
  { code: '92000875', display: 'Allopurinol 100 mg Tablet', genericName: 'Allopurinol', unit: 'tablet' },
  { code: '92000910', display: 'Asam Mefenamat 500 mg Kaplet', genericName: 'Asam Mefenamat', unit: 'tablet' },
  { code: '92000922', display: 'Natrium Diklofenak 50 mg Tablet', genericName: 'Diclofenac Sodium', unit: 'tablet' },
  { code: '92000940', display: 'Dexamethasone 0.5 mg Tablet', genericName: 'Dexamethasone', unit: 'tablet' },
  { code: '92000955', display: 'Methylprednisolone 4 mg Tablet', genericName: 'Methylprednisolone', unit: 'tablet' },
  { code: '92001012', display: 'Ambroxol 30 mg Tablet', genericName: 'Ambroxol HCl', unit: 'tablet' },
  { code: '92001025', display: 'Salbutamol 2 mg Tablet', genericName: 'Salbutamol Sulfate', unit: 'tablet' },
  { code: '92001040', display: 'Domperidone 10 mg Tablet', genericName: 'Domperidone', unit: 'tablet' },
  { code: '92001055', display: 'Ranitidine 150 mg Tablet', genericName: 'Ranitidine HCl', unit: 'tablet' },
  { code: '92001070', display: 'Loperamide HCl 2 mg Tablet', genericName: 'Loperamide', unit: 'tablet' },
  { code: '92001085', display: 'Azithromycin 500 mg Tablet', genericName: 'Azithromycin', unit: 'tablet' },
  { code: '92001095', display: 'Cefixime 100 mg Kapsul', genericName: 'Cefixime', unit: 'kapsul' },
];

export const PCARE_DISCHARGE_STATUSES = [
  { code: '3', label: 'Berobat Jalan (Selesai di FKTP)' },
  { code: '4', label: 'Rujuk Vertikal (Ke Rumah Sakit / FKRTL)' },
  { code: '6', label: 'Rujuk Horizontal (Ke FKTP Lain)' },
  { code: '2', label: 'Pulang Atas Permintaan Sendiri' },
];

export const PCARE_REFERRAL_FACILITIES = [
  { code: '0112R001', name: 'RSUD Dr. H. Moch. Ansari Saleh' },
  { code: '0112R002', name: 'RSUD Ulin Banjarmasin' },
  { code: '0112R003', name: 'RS Islam Banjarmasin' },
  { code: '0112R004', name: 'RS Sari Mulia Banjarmasin' },
];

export const PCARE_REFERRAL_POLIS = [
  { code: 'INT', name: 'Poli Penyakit Dalam' },
  { code: 'ANA', name: 'Poli Anak' },
  { code: 'BED', name: 'Poli Bedah Umum' },
  { code: 'MAT', name: 'Poli Mata' },
  { code: 'THT', name: 'Poli THT-KL' },
  { code: 'SAR', name: 'Poli Saraf' },
  { code: 'JAN', name: 'Poli Jantung' },
  { code: 'OBG', name: 'Poli Kebidanan & Kandungan' },
];

export function searchIcd10(query = '', limit = 20) {
  const q = query.trim().toLowerCase();
  if (!q) return ICD10_CATALOG.slice(0, limit);
  return ICD10_CATALOG.filter(
    (item) =>
      item.code.toLowerCase().includes(q) ||
      item.display.toLowerCase().includes(q) ||
      item.indonesian.toLowerCase().includes(q)
  ).slice(0, limit);
}

export function searchKfa(query = '', limit = 20) {
  const q = query.trim().toLowerCase();
  if (!q) return KFA_CATALOG.slice(0, limit);
  return KFA_CATALOG.filter(
    (item) =>
      item.code.toLowerCase().includes(q) ||
      item.display.toLowerCase().includes(q) ||
      item.genericName.toLowerCase().includes(q)
  ).slice(0, limit);
}
