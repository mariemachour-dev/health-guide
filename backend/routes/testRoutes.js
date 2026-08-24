const express = require('express');
const router = express.Router();

router.post('/predict-risk', (req, res) => {
  res.json({ message: 'test route works' });
});

module.exports = router;