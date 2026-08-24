const bcrypt = require('bcryptjs');
const { sequelize } = require('./config/db');
const User = require('./models/User');
const DailyHealthRecord = require('./models/DailyHealthRecord');
const AIReport = require('./models/AIReport');
const Appointment = require('./models/Appointment');
const Prescription = require('./models/Prescription');
const Medication = require('./models/Medication');

// Connect and sync first
async function seed() {
  try {
    await sequelize.sync({ force: true }); // Reset DB for clean seed
    console.log('🔄 Database synced');

    // Create test patient
    const patientPassword = await bcrypt.hash('patient123', 12);
    const patient = await User.create({
      id: 'patient-uuid-001',
      name: 'John Doe',
      email: 'patient@example.com',
      password: patientPassword,
      role: 'patient',
      dateOfBirth: '1985-03-15',
      gender: 'male',
      phone: '+1-555-0123'
    });
    console.log('✅ Patient created:', patient.email);

    // Create test doctor
    const doctorPassword = await bcrypt.hash('doctor123', 12);
    const doctor = await User.create({
      id: 'doctor-uuid-001',
      name: 'Dr. Jane Smith',
      email: 'doctor@example.com',
      password: doctorPassword,
      role: 'doctor',
      specialty: 'Cardiologist',
      medicalLicense: 'MD-12345',
      clinicName: 'HeartCare Clinic',
      bio: '10+ years experience in cardiology and preventive care.',
      isVerified: true,
      phone: '+1-555-0987'
    });
    console.log('✅ Doctor created:', doctor.email);

    // Seed 30 days of health data (all metrics)
    const healthDates = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      healthDates.push(date.toISOString().split('T')[0]);
    }

    for (let i = 0; i < healthDates.length; i++) {
      const normalBP = i % 3 === 0; // Some abnormal readings
      await DailyHealthRecord.create({
        userId: patient.id,
        date: healthDates[i],
        systolic: normalBP ? 118 + Math.floor(Math.random() * 10) : 145 + Math.floor(Math.random() * 15),
        diastolic: normalBP ? 76 + Math.floor(Math.random() * 8) : 95 + Math.floor(Math.random() * 10),
        heart_rate: 70 + Math.floor(Math.random() * 20),
        temperature: 36.6 + (Math.random() - 0.5),
        weight: 78 + (Math.sin(i / 5) * 2),
        height: 175,
        blood_sugar: 95 + Math.floor(Math.random() * 30),
        glucoseType: Math.random() > 0.5 ? 'fasting' : 'after_meal',
        steps: 5000 + Math.floor(Math.random() * 8000),
        sleepHours: 6 + Math.random() * 3,
        waterIntake: 1500 + Math.floor(Math.random() * 1000),
        mood: ['good', 'average', 'tired'][Math.floor(Math.random() * 3)],
        notes: i === 5 ? 'Felt dizzy after workout' : null
      });
    }
    console.log('✅ Seeded 30 days health records (incl. abnormal BP/glucose)');

    // BMI calculation will auto-trigger via hook/controller
    const latestRecord = await DailyHealthRecord.findOne({
      where: { userId: patient.id },
      order: [['date', 'DESC']]
    });
    console.log('📊 Latest: BP', `${latestRecord.systolic}/${latestRecord.diastolic}`, 'Glucose:', latestRecord.blood_sugar);

    // Seed AI Reports (5 unreviewed, 5 reviewed)
    const aiSymptoms = ['chest pain', 'shortness of breath', 'fatigue', 'headache', 'dizziness'];
    for (let i = 0; i < 10; i++) {
      const reviewed = i >= 5;
      await AIReport.create({
        userId: patient.id,
        inputType: ['symptoms', 'image', 'vitals'][Math.floor(Math.random() * 3)],
        inputData: { symptoms: [aiSymptoms[Math.floor(Math.random() * aiSymptoms.length)]] },
        prediction: `AI detected ${reviewed ? 'moderate' : 'high'} risk of ${['hypertension', 'diabetes', 'anemia'][Math.floor(Math.random() * 3)]}`,
        confidenceScore: 75 + Math.floor(Math.random() * 20),
        riskLevel: reviewed ? 'low' : ['high', 'critical', 'moderate'][Math.floor(Math.random() * 3)],
        recommendation: 'Monitor closely and consult specialist.',
        reviewedByDoctor: reviewed,
        doctorId: reviewed ? doctor.id : null,
        doctorNotes: reviewed ? 'Reviewed - patient stable, continue monitoring BP' : null
      });
    }
    console.log('✅ Seeded 10 AI reports (5 pending doctor review)');

    // Seed Appointments (mix of statuses)
    await Appointment.bulkCreate([
      {
        id: 'appt-001',
        userId: patient.id,
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        time: '10:00',
        endTime: '11:00',
        location: 'HeartCare Clinic - Room 3',
        status: 'upcoming',
        notes: 'Follow-up on high BP readings'
      },
      {
        id: 'appt-002',
        userId: patient.id,
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        time: '14:30',
        endTime: '15:30',
        location: 'HeartCare Clinic - Telehealth',
        status: 'confirmed',
        notes: 'Review AI analysis & glucose trends'
      },
      {
        id: 'appt-003',
        userId: patient.id,
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        time: '09:00',
        endTime: '10:00',
        location: 'HeartCare Clinic',
        status: 'completed',
        notes: 'BP controlled, prescribed meds'
      }
    ]);
    console.log('✅ Seeded 3 appointments (upcoming/confirmed/completed)');

    // Seed Prescriptions (from doctor to patient)
    await Prescription.bulkCreate([
      {
        id: 'rx-001',
        patientId: patient.id,
        doctorId: doctor.id,
        medicationName: 'Metformin',
        dosage: '500mg',
        frequency: '2x daily',
        duration: '90 days',
        instructions: 'Take with meals',
        startDate: '2024-01-15',
        status: 'active'
      },
      {
        id: 'rx-002',
        patientId: patient.id,
        doctorId: doctor.id,
        medicationName: 'Lisinopril',
        dosage: '10mg',
        frequency: '1x daily',
        duration: 'ongoing',
        instructions: 'Morning dose',
        startDate: '2024-01-20',
        status: 'active'
      }
    ]);
    console.log('✅ Seeded 2 active prescriptions');

    // Seed Patient Medications (self-tracked)
    await Medication.bulkCreate([
      {
        id: 'med-001',
        userId: patient.id,
        name: 'Aspirin',
        dosage: '81mg',
        frequency: 'daily',
        startDate: '2024-01-01',
        active: true
      },
      {
        id: 'med-002',
        userId: patient.id,
        name: 'Vitamin D',
        dosage: '2000IU',
        frequency: 'daily',
        active: true
      }
    ]);
    console.log('✅ Seeded 2 patient medications');

    console.log('\n🎉 SEED COMPLETE!');
    console.log('👤 Test Accounts:');
    console.log('   Patient: patient@example.com / patient123');
    console.log('   Doctor:  doctor@example.com / doctor123');
    console.log('\n🚀 Backend ready at http://localhost:3000');
    console.log('🌐 Frontend at http://localhost:5173');
    console.log('\n📊 Expected Dashboard Data:');
    console.log('- 30 health records (some abnormal BP/glucose)');
    console.log('- 10 AI reports (5 pending review)');
    console.log('- 2 active prescriptions');
    console.log('- 3 appointments');
    console.log('- Stats/charts/alerts functional');
    
  } catch (error) {
    console.error('❌ Seed error:', error);
  } finally {
    await sequelize.close();
  }
}

seed();

