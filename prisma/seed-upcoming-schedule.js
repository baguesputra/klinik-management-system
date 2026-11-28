// prisma/seed-upcoming-schedule.js
// Idempotent, non-destructive seed script for 24 diverse dummy patients
// and 1 full month ahead of appointment schedules (today WIB .. +30 days).
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DAY_KEYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const PEDIATRIC_PATIENTS = [
  {
    name: 'Aisyah Putri Azzahra',
    email: 'aisyah.azzahra@dummy.klinik.id',
    phone: '081351000101',
    dob: '2021-04-12',
    gender: 'PEREMPUAN',
    bloodType: 'O',
    allergies: null,
    address: 'Jl. A. Yani Km 4,5 No. 18, Banjarmasin Timur',
    emergencyContact: '081251000101 (Ibu Aisyah)',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Kenzo Pratama Wijaya',
    email: 'kenzo.pratama@dummy.klinik.id',
    phone: '081351000102',
    dob: '2019-09-23',
    gender: 'LAKI_LAKI',
    bloodType: 'A',
    allergies: 'Debu rumah',
    address: 'Jl. Pramuka Komplek Melati Indah No. 7, Banjarmasin',
    emergencyContact: '081251000102 (Ayah Kenzo)',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: true,
  },
  {
    name: 'Nayla Ramadhani',
    email: 'nayla.ramadhani@dummy.klinik.id',
    phone: '081351000103',
    dob: '2023-02-14',
    gender: 'PEREMPUAN',
    bloodType: 'B',
    allergies: 'Susu sapi',
    address: 'Jl. Gatot Subroto No. 42, Banjarmasin Timur',
    emergencyContact: '081251000103 (Ibu Nayla)',
    hasBpjs: false,
    bpjsClass: null,
    satusehatSynced: false,
  },
  {
    name: 'Rafiq Alfarizi',
    email: 'rafiq.alfarizi@dummy.klinik.id',
    phone: '081351000104',
    dob: '2017-11-05',
    gender: 'LAKI_LAKI',
    bloodType: 'AB',
    allergies: null,
    address: 'Jl. Kayutangi Ujung Blok C No. 12, Banjarmasin Utara',
    emergencyContact: '081251000104 (Orang Tua Rafiq)',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Kirana Maharani',
    email: 'kirana.maharani@dummy.klinik.id',
    phone: '081351000105',
    dob: '2024-07-19',
    gender: 'PEREMPUAN',
    bloodType: 'O',
    allergies: null,
    address: 'Jl. Veteran Gang Mawar No. 9, Banjarmasin Tengah',
    emergencyContact: '081251000105 (Ibu Kirana)',
    hasBpjs: true,
    bpjsClass: 'Kelas III',
    satusehatSynced: true,
  },
  {
    name: 'Daffa Ardiansyah',
    email: 'daffa.ardiansyah@dummy.klinik.id',
    phone: '081351000106',
    dob: '2020-01-30',
    gender: 'LAKI_LAKI',
    bloodType: 'A',
    allergies: 'Telur',
    address: 'Jl. Sultan Adam No. 88, Banjarmasin Utara',
    emergencyContact: '081251000106 (Ayah Daffa)',
    hasBpjs: false,
    bpjsClass: null,
    satusehatSynced: true,
  },
];

const ADULT_PATIENTS = [
  {
    name: 'Rizky Ramadhan',
    email: 'rizky.ramadhan@dummy.klinik.id',
    phone: '081351000201',
    dob: '1998-03-17',
    gender: 'LAKI_LAKI',
    bloodType: 'O',
    allergies: null,
    address: 'Jl. Lambung Mangkurat No. 25, Banjarmasin Tengah',
    emergencyContact: '081251000201',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Nadia Kusuma Wardhani',
    email: 'nadia.kusuma@dummy.klinik.id',
    phone: '081351000202',
    dob: '1995-08-08',
    gender: 'PEREMPUAN',
    bloodType: 'A',
    allergies: 'Udang / Seafood',
    address: 'Jl. Pangeran Antasari No. 61, Banjarmasin Tengah',
    emergencyContact: '081251000202',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: true,
  },
  {
    name: 'Dimas Prasetyo',
    email: 'dimas.prasetyo@dummy.klinik.id',
    phone: '081351000203',
    dob: '1992-12-01',
    gender: 'LAKI_LAKI',
    bloodType: 'B',
    allergies: null,
    address: 'Jl. Belitung Darat No. 14, Banjarmasin Barat',
    emergencyContact: '081251000203',
    hasBpjs: false,
    bpjsClass: null,
    satusehatSynced: false,
  },
  {
    name: 'Fitria Nurhaliza',
    email: 'fitria.nurhaliza@dummy.klinik.id',
    phone: '081351000204',
    dob: '2001-06-21',
    gender: 'PEREMPUAN',
    bloodType: 'O',
    allergies: 'Sulfa',
    address: 'Jl. Brigjen Hasan Basri No. 33, Banjarmasin Utara',
    emergencyContact: '081251000204',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: true,
  },
  {
    name: 'Bagus Setiawan',
    email: 'bagus.setiawan@dummy.klinik.id',
    phone: '081351000205',
    dob: '1989-10-11',
    gender: 'LAKI_LAKI',
    bloodType: 'AB',
    allergies: null,
    address: 'Jl. Kuripan No. 19, Banjarmasin Timur',
    emergencyContact: '081251000205',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Intan Permatasari',
    email: 'intan.permatasari@dummy.klinik.id',
    phone: '081351000206',
    dob: '1997-01-25',
    gender: 'PEREMPUAN',
    bloodType: 'A',
    allergies: 'Amoxicillin',
    address: 'Jl. S. Parman No. 52, Banjarmasin Tengah',
    emergencyContact: '081251000206',
    hasBpjs: false,
    bpjsClass: null,
    satusehatSynced: true,
  },
  {
    name: 'Fajar Nugroho',
    email: 'fajar.nugroho@dummy.klinik.id',
    phone: '081351000207',
    dob: '1985-05-04',
    gender: 'LAKI_LAKI',
    bloodType: 'B',
    allergies: null,
    address: 'Jl. Kelayan A No. 70, Banjarmasin Selatan',
    emergencyContact: '081251000207',
    hasBpjs: true,
    bpjsClass: 'Kelas III',
    satusehatSynced: true,
  },
  {
    name: 'Lestari Wulandari',
    email: 'lestari.wulandari@dummy.klinik.id',
    phone: '081351000208',
    dob: '1993-09-14',
    gender: 'PEREMPUAN',
    bloodType: 'O',
    allergies: null,
    address: 'Jl. Banua Anyar No. 8, Banjarmasin Timur',
    emergencyContact: '081251000208',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Hendra Wijaya Kusuma',
    email: 'hendra.kusuma@dummy.klinik.id',
    phone: '081351000209',
    dob: '1984-02-28',
    gender: 'LAKI_LAKI',
    bloodType: 'A',
    allergies: 'Aspirin',
    address: 'Jl. Pemurus Dalam No. 37, Banjarmasin Selatan',
    emergencyContact: '081251000209',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: false,
  },
  {
    name: 'Putri Melati Sari',
    email: 'putri.melati@dummy.klinik.id',
    phone: '081351000210',
    dob: '2003-07-07',
    gender: 'PEREMPUAN',
    bloodType: 'B',
    allergies: null,
    address: 'Jl. Pekapuran Raya No. 21, Banjarmasin Timur',
    emergencyContact: '081251000210',
    hasBpjs: false,
    bpjsClass: null,
    satusehatSynced: true,
  },
];

const ELDERLY_PATIENTS = [
  {
    name: 'H. Ahmad Fauzi',
    email: 'ahmad.fauzi@dummy.klinik.id',
    phone: '081351000301',
    dob: '1958-03-10',
    gender: 'LAKI_LAKI',
    bloodType: 'O',
    allergies: null,
    address: 'Jl. Masjid Jami No. 11, Banjarmasin Utara',
    emergencyContact: '081251000301 (Anak)',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Hj. Siti Aminah',
    email: 'siti.aminah@dummy.klinik.id',
    phone: '081351000302',
    dob: '1962-11-18',
    gender: 'PEREMPUAN',
    bloodType: 'A',
    allergies: 'Ibuprofen',
    address: 'Jl. Sungai Jingah No. 29, Banjarmasin Utara',
    emergencyContact: '081251000302 (Keluarga)',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: true,
  },
  {
    name: 'Sudirman Effendi',
    email: 'sudirman.effendi@dummy.klinik.id',
    phone: '081351000303',
    dob: '1955-08-22',
    gender: 'LAKI_LAKI',
    bloodType: 'B',
    allergies: null,
    address: 'Jl. Teluk Dalam No. 45, Banjarmasin Tengah',
    emergencyContact: '081251000303',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: true,
  },
  {
    name: 'Endang Sri Wahyuni',
    email: 'endang.wahyuni@dummy.klinik.id',
    phone: '081351000304',
    dob: '1966-01-15',
    gender: 'PEREMPUAN',
    bloodType: 'AB',
    allergies: null,
    address: 'Jl. Cempaka Besar No. 16, Banjarmasin Tengah',
    emergencyContact: '081251000304',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: true,
  },
  {
    name: 'Mulyono Hadi',
    email: 'mulyono.hadi@dummy.klinik.id',
    phone: '081351000305',
    dob: '1960-05-27',
    gender: 'LAKI_LAKI',
    bloodType: 'O',
    allergies: 'Penisilin',
    address: 'Jl. Kuin Selatan No. 54, Banjarmasin Barat',
    emergencyContact: '081251000305',
    hasBpjs: true,
    bpjsClass: 'Kelas III',
    satusehatSynced: true,
  },
  {
    name: 'Kartini Puspitasari',
    email: 'kartini.puspita@dummy.klinik.id',
    phone: '081351000306',
    dob: '1970-04-21',
    gender: 'PEREMPUAN',
    bloodType: 'A',
    allergies: null,
    address: 'Jl. Dharma Praja No. 3, Banjarmasin Timur',
    emergencyContact: '081251000306',
    hasBpjs: false,
    bpjsClass: null,
    satusehatSynced: true,
  },
  {
    name: 'Slamet Riyadi',
    email: 'slamet.riyadi@dummy.klinik.id',
    phone: '081351000307',
    dob: '1964-10-03',
    gender: 'LAKI_LAKI',
    bloodType: 'B',
    allergies: null,
    address: 'Jl. Jahri Saleh No. 22, Banjarmasin Utara',
    emergencyContact: '081251000307',
    hasBpjs: true,
    bpjsClass: 'Kelas I',
    satusehatSynced: false,
  },
  {
    name: 'Ratna Dewi Lestari',
    email: 'ratna.dewi@dummy.klinik.id',
    phone: '081351000308',
    dob: '1973-12-09',
    gender: 'PEREMPUAN',
    bloodType: 'O',
    allergies: 'Kacang',
    address: 'Jl. Lingkar Dalam Selatan No. 66, Banjarmasin Selatan',
    emergencyContact: '081251000308',
    hasBpjs: true,
    bpjsClass: 'Kelas II',
    satusehatSynced: true,
  },
];

const COMPLAINTS_BY_POLI = {
  'POLI-UMUM': [
    'Demam naik turun, batuk berdahak, dan tenggorokan nyeri sejak 2 hari',
    'Sakit kepala tegang, leher kaku, dan kurang tidur',
    'Nyeri ulu hati, perih, dan mual terutama setelah makan terlambat',
    'Pilek, bersin-bersin pagi hari, dan hidung tersumbat',
    'Badan pegal-pegal, meriang, dan nafsu makan menurun',
    'Gatal-gatal dan ruam kemerahan pada lengan sejak kemarin',
    'Mata terasa perih, berair, dan kemerahan ringan',
    'Kontrol luka pasca jahit dan ganti perban rutin',
    'Diare ringan 4x sehari disertai mulas perut',
    'Pemeriksaan surat keterangan sehat untuk keperluan kerja',
    'Pusing berputar ringan saat bangun tidur',
    'Batuk kering berkepanjangan lebih dari 1 minggu',
    'Sakit gigi geraham disertai bengkak gusi ringan',
    'Kontrol tekanan darah rutin dan konsultasi keluhan lemas',
  ],
  'POLI-ANAK': [
    'Anak demam 38,4°C sejak tadi malam disertai rewel',
    'Batuk pilek sejak 3 hari dan nafsu makan menurun',
    'Jadwal imunisasi lanjutan dan pemantauan tumbuh kembang anak',
    'Ruam merah di pipi dan leher akibat alergi makanan / biang keringat',
    'Diare cair 3x sejak pagi, masih mau minum ASI/oralit',
    'Konsultasi berat badan anak yang stagnan dalam 2 bulan terakhir',
    'Nyeri menelan dan amandel kemerahan disertai demam ringan',
    'Kontrol pasca demam berdarah ringan dan evaluasi trombosit',
    'Telinga kanan sering dipegang anak disertai keluhan nyeri',
    'Batuk mengi ringan saat malam hari / cuaca dingin',
    'Pemeriksaan rutin kesehatan anak usia prasekolah',
    'Sariawan di mulut membuat anak sulit makan',
  ],
  'POLI-DALAM': [
    'Kontrol hipertensi esensial bulanan (Prolanis) dan evaluasi obat',
    'Kontrol gula darah puasa & HbA1c Diabetes Melitus Tipe 2',
    'Nyeri dada kiri tumpul tidak menjalar disertai mudah lelah',
    'Pusing berkepanjangan dan tengkuk berat dengan riwayat tekanan darah tinggi',
    'Asam lambung kronis (GERD), rasa panas di dada setelah makan',
    'Kaki kesemutan dan kebas terutama pada malam hari (neuropati)',
    'Kontrol kolesterol total dan asam urat berkala',
    'Sesak napas ringan saat beraktivitas dan bengkak ringan di pergelangan kaki',
    'Nyeri sendi lutut dan jari tangan pagi hari disertai kekakuan',
    'Evaluasi fungsi ginjal dan tekanan darah rutin',
    'Keluhan mudah haus, sering buang air kecil malam hari, berat badan turun',
    'Kontrol terapi pasca rawat jalan dislipidemia dan hipertensi',
  ],
};

function hashSeed(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function parseHHMMToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
}

function formatMinutesToHHMM(totalMinutes) {
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function getPoliTag(poliCode) {
  if (!poliCode) return 'POLI';
  return poliCode
    .replace(/^POLI-/i, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
}

function getWibTodayDateStr() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function addWibDays(dateStr, offsetDays) {
  const noonWib = new Date(`${dateStr}T05:00:00.000Z`);
  return new Date(noonWib.getTime() + offsetDays * 86400000);
}

function classifyAgeGroup(dob, refYear) {
  const age = refYear - new Date(dob).getUTCFullYear();
  if (age <= 14) return 'ANAK';
  if (age >= 50) return 'LANSIA';
  return 'DEWASA';
}

async function main() {
  console.log('🌱 Starting upcoming 1-month schedule & diverse patient seed...');

  const [doctors, nurseUser, existingPatients, existingSchAppointments] =
    await Promise.all([
      prisma.doctor.findMany({
        include: {
          user: { select: { name: true } },
          poli: { select: { id: true, code: true, name: true } },
        },
        orderBy: { licenseNumber: 'asc' },
      }),
      prisma.user.findFirst({
        where: { role: 'PERAWAT', isActive: true },
        select: { id: true, name: true },
      }),
      prisma.patient.findMany({
        include: { user: { select: { email: true, name: true } } },
      }),
      prisma.appointment.findMany({
        where: { bookingCode: { startsWith: 'SCH-' } },
        select: { bookingCode: true },
      }),
    ]);

  if (doctors.length === 0) {
    throw new Error('No doctors found in database. Run base seed first.');
  }

  const existingBookingCodes = new Set(
    existingSchAppointments.map((a) => a.bookingCode).filter(Boolean)
  );
  const existingEmailSet = new Set(
    existingPatients.map((p) => p.user?.email).filter(Boolean)
  );
  const existingNikSet = new Set(
    existingPatients.map((p) => p.nik).filter(Boolean)
  );

  // ── 1. Seed 24 Diverse Dummy Patients (Idempotent) ────
  const allNewPatientSpecs = [
    ...PEDIATRIC_PATIENTS.map((p) => ({ ...p, group: 'ANAK' })),
    ...ADULT_PATIENTS.map((p) => ({ ...p, group: 'DEWASA' })),
    ...ELDERLY_PATIENTS.map((p) => ({ ...p, group: 'LANSIA' })),
  ];

  const hashedPassword = await bcrypt.hash('Pasien1234', 10);
  const todayWibStr = getWibTodayDateStr();
  const refYear = Number(todayWibStr.slice(0, 4));

  let patientsCreated = 0;
  let patientsSkipped = 0;

  // Keep full list of patients grouped for Poli assignment
  const patientPools = {
    ANAK: [],
    DEWASA: [],
    LANSIA: [],
  };

  for (const p of existingPatients) {
    const grp = classifyAgeGroup(p.dateOfBirth, refYear);
    patientPools[grp].push(p);
  }

  for (let i = 0; i < allNewPatientSpecs.length; i++) {
    const spec = allNewPatientSpecs[i];
    const birthYear = spec.dob.slice(0, 4);
    const nik = `637102${birthYear}${String(i + 1).padStart(6, '0')}`;
    const bpjsNo = spec.hasBpjs
      ? `0002268${String(i + 1).padStart(6, '0')}`
      : null;

    if (existingEmailSet.has(spec.email) || existingNikSet.has(nik)) {
      patientsSkipped++;
      continue;
    }

    // Also check if User already exists without Patient profile
    const existingUser = await prisma.user.findUnique({
      where: { email: spec.email },
      include: { patient: true },
    });

    if (existingUser?.patient) {
      patientPools[spec.group].push({
        ...existingUser.patient,
        user: { email: existingUser.email, name: existingUser.name },
      });
      patientsSkipped++;
      continue;
    }

    const createdPatient = await prisma.$transaction(async (tx) => {
      const user = existingUser
        ? existingUser
        : await tx.user.create({
            data: {
              name: spec.name,
              email: spec.email,
              password: hashedPassword,
              role: 'PASIEN',
              isActive: true,
              isVerified: true,
              phone: spec.phone,
            },
          });

      return tx.patient.create({
        data: {
          userId: user.id,
          dateOfBirth: new Date(`${spec.dob}T00:00:00.000Z`),
          gender: spec.gender,
          address: spec.address,
          bloodType: spec.bloodType,
          allergies: spec.allergies,
          emergencyContact: spec.emergencyContact,
          nik,
          bpjsNo,
          bpjsClass: spec.bpjsClass,
          bpjsStatus: spec.hasBpjs ? 'AKTIF' : null,
          bpjsProviderName: spec.hasBpjs ? 'Klinik Pratama Sehat Sentosa' : null,
          satusehatPatientId: spec.satusehatSynced
            ? `P20000002${String(i + 1).padStart(3, '0')}`
            : null,
        },
        include: { user: { select: { email: true, name: true } } },
      });
    });

    patientPools[spec.group].push(createdPatient);
    existingEmailSet.add(spec.email);
    existingNikSet.add(nik);
    patientsCreated++;
  }

  console.log(
    `👥 Patients: +${patientsCreated} created, ${patientsSkipped} already existed (Total pools: ANAK=${patientPools.ANAK.length}, DEWASA=${patientPools.DEWASA.length}, LANSIA=${patientPools.LANSIA.length})`
  );

  // ── 2. Generate 1-Month Ahead Schedule (dayOffset 0..30) ─
  let appointmentsCreated = 0;
  let appointmentsSkipped = 0;
  let triagesCreated = 0;
  const statsByPoli = {};
  const statsByStatus = {};
  const statsBySource = {};

  for (let dayOffset = 0; dayOffset <= 30; dayOffset++) {
    const dayNoonUtc = addWibDays(todayWibStr, dayOffset);
    const dateStr = dayNoonUtc.toISOString().slice(0, 10);
    const dateCompact = dateStr.replace(/-/g, '');
    const dayKey = DAY_KEYS[dayNoonUtc.getUTCDay()];
    const isWeekend = dayKey === 'saturday' || dayKey === 'sunday';

    const dateStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dateEnd = new Date(`${dateStr}T23:59:59.999Z`);

    for (const doctor of doctors) {
      const slotRange = doctor.schedule?.[dayKey];
      if (!Array.isArray(slotRange) || slotRange.length < 2) {
        continue;
      }

      const poliCode = doctor.poli?.code || 'POLI-UMUM';
      const poliTag = getPoliTag(poliCode);

      const startMin = parseHHMMToMinutes(slotRange[0]);
      const endMin = parseHHMMToMinutes(slotRange[1]);

      // Determine slot count for this doctor on this date
      const seedInt = hashSeed(`${dateStr}-${poliCode}-${doctor.id}`);
      let slotCount;
      if (dayOffset === 0) {
        slotCount = poliCode === 'POLI-UMUM' ? 6 : 4;
      } else if (poliCode === 'POLI-UMUM') {
        slotCount = isWeekend ? 3 + (seedInt % 2) : 5 + (seedInt % 2);
      } else {
        slotCount = 3 + (seedInt % 3); // 3..5
      }

      // Query existing appointments for this (doctor, date) once
      const existingDayApts = await prisma.appointment.findMany({
        where: {
          doctorId: doctor.id,
          date: { gte: dateStart, lte: dateEnd },
        },
        select: { patientId: true, queueNumber: true },
      });

      let nextQueue = existingDayApts.reduce(
        (max, a) => Math.max(max, a.queueNumber),
        0
      );
      const bookedPatientIds = new Set(existingDayApts.map((a) => a.patientId));

      // Build candidate patient pool matched to Poli
      let candidatePool;
      if (poliCode === 'POLI-ANAK') {
        candidatePool = patientPools.ANAK;
      } else if (poliCode === 'POLI-DALAM') {
        candidatePool = [...patientPools.LANSIA, ...patientPools.DEWASA];
      } else {
        // POLI-UMUM: mostly adults & elderly + occasional pediatric patient
        candidatePool = [
          ...patientPools.DEWASA,
          ...patientPools.LANSIA,
          ...patientPools.ANAK.slice(0, 2),
        ];
      }

      const complaints =
        COMPLAINTS_BY_POLI[poliCode] || COMPLAINTS_BY_POLI['POLI-UMUM'];

      const safeStart = startMin + 15;
      const safeEnd = Math.min(endMin - 15, 15 * 60 + 45);
      const span = Math.max(safeEnd - safeStart, slotCount * 15);
      const stepMinutes = Math.max(
        15,
        Math.floor(span / Math.max(slotCount, 1))
      );

      for (let slotIdx = 0; slotIdx < slotCount; slotIdx++) {
        const bookingCode = `SCH-${dateCompact}-${poliTag}-${String(slotIdx + 1).padStart(2, '0')}`;
        if (existingBookingCodes.has(bookingCode)) {
          appointmentsSkipped++;
          continue;
        }

        // Pick a non-colliding patient from candidatePool deterministically
        let chosenPatient = null;
        for (let attempt = 0; attempt < candidatePool.length; attempt++) {
          const idx =
            (seedInt + slotIdx * 5 + attempt) % candidatePool.length;
          const candidate = candidatePool[idx];
          if (candidate && !bookedPatientIds.has(candidate.id)) {
            chosenPatient = candidate;
            break;
          }
        }

        if (!chosenPatient) {
          appointmentsSkipped++;
          continue;
        }

        const slotMinutes = Math.min(
          safeStart + slotIdx * stepMinutes,
          safeEnd
        );
        const slotHHMM = formatMinutesToHHMM(slotMinutes);
        const aptDate = new Date(`${dateStr}T${slotHHMM}:00+07:00`);

        const slotSeed = hashSeed(`${bookingCode}-${chosenPatient.id}`);
        const isBpjs = Boolean(chosenPatient.bpjsNo) && slotSeed % 5 !== 0;

        let source;
        if (isBpjs) {
          const sources = ['WALK_IN', 'WEB', 'MOBILE_JKN'];
          source = sources[slotSeed % 3];
        } else {
          source = slotSeed % 2 === 0 ? 'WEB' : 'WALK_IN';
        }

        let status = 'MENUNGGU';
        let notes = null;
        let calledAt = null;
        let callCount = 0;
        let callTarget = null;

        if (dayOffset === 0) {
          if (slotIdx === 0) {
            status = 'DIPANGGIL';
            calledAt = new Date();
            callCount = 1;
            callTarget = 'POLI';
          }
        } else if (slotSeed % 17 === 0) {
          // ~6% DIBATALKAN on upcoming days
          status = 'DIBATALKAN';
          notes = 'Pasien mengajukan penjadwalan ulang';
        }

        const complaint = complaints[(slotSeed + slotIdx) % complaints.length];
        nextQueue += 1;

        const createdApt = await prisma.appointment.create({
          data: {
            patientId: chosenPatient.id,
            doctorId: doctor.id,
            poliId: doctor.poliId,
            date: aptDate,
            queueNumber: nextQueue,
            complaint,
            status,
            notes,
            source,
            bookingCode,
            isBpjs,
            bpjsNo: isBpjs ? chosenPatient.bpjsNo : null,
            calledAt,
            callCount,
            callTarget,
          },
        });

        bookedPatientIds.add(chosenPatient.id);
        existingBookingCodes.add(bookingCode);
        appointmentsCreated++;

        statsByPoli[poliCode] = (statsByPoli[poliCode] || 0) + 1;
        statsByStatus[status] = (statsByStatus[status] || 0) + 1;
        statsBySource[source] = (statsBySource[source] || 0) + 1;

        // Seed Triage for slot #1 and slot #2 today so Perawat/Dokter workbench looks live
        if (dayOffset === 0 && (slotIdx === 0 || slotIdx === 1) && nurseUser) {
          const isChild = poliCode === 'POLI-ANAK';
          await prisma.triage.create({
            data: {
              appointmentId: createdApt.id,
              nurseId: nurseUser.id,
              bloodPressure: isChild ? '95/65' : '122/78',
              heartRate: isChild ? 104 : 82,
              respiratoryRate: isChild ? 24 : 18,
              temperature: slotIdx === 0 ? 37.6 : 36.7,
              spo2: 98,
              weight: isChild ? 19 : 64,
              height: isChild ? 112 : 167,
              chiefComplaint: complaint,
              allergyNotes: chosenPatient.allergies || 'Tidak ada alergi tercatat',
              triageNotes:
                slotIdx === 0
                  ? 'TTV selesai, pasien dipanggil menuju poli pemeriksaan'
                  : 'TTV lengkap, pasien siap masuk antrean pemeriksaan dokter',
            },
          });
          triagesCreated++;
        }
      }
    }
  }

  const endWibStr = addWibDays(todayWibStr, 30).toISOString().slice(0, 10);

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📅 Upcoming 1-Month Schedule Seed Summary');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`  Rentang Tanggal WIB : ${todayWibStr} s.d. ${endWibStr} (31 hari)`);
  console.log(`  Pasien Baru         : +${patientsCreated} (dilewati/existing: ${patientsSkipped})`);
  console.log(`  Jadwal Dibuat       : +${appointmentsCreated} (dilewati/existing: ${appointmentsSkipped})`);
  console.log(`  Triage Hari Ini     : +${triagesCreated}`);
  console.log('  Breakdown Poli      :', JSON.stringify(statsByPoli));
  console.log('  Breakdown Status    :', JSON.stringify(statsByStatus));
  console.log('  Breakdown Sumber    :', JSON.stringify(statsBySource));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

main()
  .catch((err) => {
    console.error('❌ Upcoming schedule seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
