require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const http = require('http');
const { Server } = require('socket.io');
const { connectDB } = require('./config/db');
const setupSwagger = require('./config/swagger');
if (!process.env.JWT_SECRET) {
  console.error('❌ FATAL: JWT_SECRET environment variable is required');
  process.exit(1);
}
if (!process.env.OPENROUTER_API_KEY) {
  console.error('❌ FATAL: OPENROUTER_API_KEY environment variable is required');
  process.exit(1);
}
const User = require('./models/User');
const AIReport = require('./models/AIReport');
const DailyHealthRecord = require('./models/DailyHealthRecord');
const Medication = require('./models/Medication');
const Appointment = require('./models/Appointment');
const HealthProfile = require('./models/HealthProfile');
const ChatSession = require('./models/ChatSession');
const ChatMessage = require('./models/ChatMessage');
const HealthAlert = require('./models/HealthAlert');
const MedicationLog = require('./models/MedicationLog');
const AIPrediction = require('./models/AIPrediction');
const DoctorNote = require('./models/DoctorNote');

User.hasMany(DailyHealthRecord, { foreignKey: 'userId', constraints: false });

ChatSession.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasMany(ChatSession, { foreignKey: 'userId' });
ChatSession.belongsTo(User, { foreignKey: 'doctorId', as: 'doctor' });
User.hasMany(ChatSession, { foreignKey: 'doctorId', as: 'doctorSessions' });

ChatMessage.belongsTo(ChatSession, { foreignKey: 'sessionId' });
ChatSession.hasMany(ChatMessage, { foreignKey: 'sessionId' });
const Prescription = require('./models/Prescription');
User.hasOne(HealthProfile, { foreignKey: 'userId' });
User.hasMany(Medication, { foreignKey: 'userId' });
User.hasMany(Appointment, { foreignKey: 'userId' });
User.hasMany(Appointment, { foreignKey: 'doctorId', as: 'doctorAppointments' });

User.hasMany(HealthAlert, { foreignKey: 'userId' });

User.hasMany(MedicationLog, { foreignKey: 'userId' });

User.hasMany(AIPrediction, { foreignKey: 'userId' });

User.hasMany(DoctorNote, { foreignKey: 'patientId', as: 'patientNotes', constraints: false });
User.hasMany(DoctorNote, { foreignKey: 'doctorId', as: 'doctorNotes', constraints: false });
const authRoutes = require('./routes/authRoutes');
const healthRoutes = require('./routes/healthRoutes');
const chatRoutes = require('./routes/chatRoutes');
const aiRoutes = require('./routes/aiRoutes');
const statsRoutes = require('./routes/statsRoutes');
const medicationRoutes = require('./routes/medicationRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
console.log('[SERVER] Appointment routes file required successfully');

const profileRoutes = require('./routes/profileRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const documentRoutes = require('./routes/documentRoutes');
const patientRoutes = require('./routes/patientRoutes');
const alertRoutes = require('./routes/alertRoutes');
const aiPredictionRoutes = require('./routes/testRoutes');
const doctorNotesRoutes = require('./routes/doctorNotesRoutes_fixed');
console.log('[SERVER] All route files required successfully');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true } });
const connectedUsers = new Map();
io.on('connection', (socket) => {
  socket.on('register', (userId) => { connectedUsers.set(userId, socket.id); socket.userId = userId; });
  socket.on('join-room', (room) => { socket.join(room); });
  socket.on('send-message', (data) => { socket.to(data.room).emit('receive-message', data); });
  socket.on('disconnect', () => { if (socket.userId) connectedUsers.delete(socket.userId); });
});
app.set('io', io);
app.set('connectedUsers', connectedUsers);
connectDB();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/uploads', express.static('uploads'));
// app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500, message: { error: 'Too many requests.' } }));
app.use('/api/ai', rateLimit({ windowMs: 60 * 1000, max: 15, message: { error: 'AI limit reached. Wait a moment.' } }));
app.use('/api/auth', authRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/medications', medicationRoutes);
app.use('/api/appointments', appointmentRoutes);
console.log('[SERVER] Appointments routes loaded');

app.use('/api/profile', profileRoutes);
console.log('[SERVER] Doctor routes file loaded, about to register...');
try {
  app.use('/api/doctor', doctorRoutes);
  console.log('[SERVER] Doctor routes registered successfully');
} catch (e) {
  console.error('[SERVER] ERROR registering doctor routes:', e.message);
}

// DEBUG: Test route
app.get('/api/test', (req, res) => res.json({ message: 'Test works' }));

app.use('/api/patient', patientRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/ai', aiPredictionRoutes);
app.use('/api/doctor/notes', doctorNotesRoutes);
setupSwagger(app);
app.get('/api/status', (req, res) => res.json({ status: 'OK', timestamp: new Date() }));

// Catch unmatched routes
app.use((req, res) => {
  console.log('[DEBUG] 404 for:', req.method, req.originalUrl);
  console.log('[DEBUG] Registered routes:');
  console.log('  /api/auth', authRoutes.stack?.map(r => r.route?.path).filter(Boolean));
  console.log('  /api/doctor', doctorRoutes.stack?.map(r => r.route?.path).filter(Boolean));
  console.log('  /api/appointments', appointmentRoutes.stack?.map(r => r.route?.path).filter(Boolean));
  res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

app.use((err, req, res, next) => {
  console.error('Global error:', err.message);
  console.error('Stack:', err.stack);
  if (err.parent) console.error('Database error:', err.parent.message);
  res.status(500).json({ error: 'Internal server error', message: err.message, parent: err.parent?.message, stack: err.stack });
});
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 HealthGuide Server running on port ${PORT}`);
});
