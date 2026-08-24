const HealthProfile = require('../models/HealthProfile');

exports.getProfile = async (req, res) => {
  try {
    let profile = await HealthProfile.findOne({ where: { userId: req.user.id } });
    if (!profile) profile = await HealthProfile.create({ userId: req.user.id });
    res.json(profile);
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.updateProfile = async (req, res) => {
  try {
    // First try to find existing profile
    let profile = await HealthProfile.findOne({ where: { userId: req.user.id } });
    
    if (profile) {
      // Update existing profile
      await profile.update(req.body);
      profile = await HealthProfile.findOne({ where: { userId: req.user.id } });
    } else {
      // Create new profile
      profile = await HealthProfile.create({ ...req.body, userId: req.user.id });
    }
    
    res.json(profile);
  } catch (e) { 
    console.error('Profile update error:', e);
    res.status(500).json({ error: e.message }); 
  }
};
