const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
router.use(protect);

console.log('✅ AI Routes loaded - protect middleware applied');

router.get('/test-auth', (req, res) => {
  console.log('test-auth - user:', req.user);
  res.json({ userId: req.user?.id, userName: req.user?.name, role: req.user?.role });
});

router.post('/symptoms', aiController.analyzeSymptoms);
router.post('/vitals', aiController.analyzeVitals);
router.post('/image', aiController.upload.single('image'), aiController.analyzeImage);
router.get('/reports', (req, res) => {
  console.log('GET /ai/reports - User:', req.user?.id, req.user?.name);
  aiController.getMyReports(req, res);
});
router.get('/reports/:id', aiController.getReport);
router.get('/dashboard', restrictTo('doctor', 'admin'), aiController.getDoctorDashboard);
router.post('/doctor-summary', restrictTo('doctor', 'admin'), aiController.getDoctorSummary);
router.get('/patient/:patientId/reports', restrictTo('doctor', 'admin'), aiController.getPatientReports);
router.patch('/reports/:id/review', restrictTo('doctor', 'admin'), aiController.reviewReport);
module.exports = router;
