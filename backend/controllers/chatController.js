const { v4: uuidv4 } = require('uuid');
const ChatSession = require('../models/ChatSession');
const ChatMessage = require('../models/ChatMessage');
const { generateChatResponse } = require('../services/smartAssistantService');
const { triageSymptoms } = require('../services/recommendationService');

exports.startSession = async (req, res) => {
  try {
    const session = await ChatSession.create({
      userId: req.user.id,
      title: req.body.title || 'Health Consultation',
      category: req.body.category || 'general'
    });
    res.status(201).json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { sessionId, message, healthContext } = req.body;
    if (!message || !sessionId) return res.status(400).json({ error: 'sessionId and message are required.' });

    const session = await ChatSession.findOne({ where: { id: sessionId, userId: req.user.id } });
    if (!session) return res.status(404).json({ error: 'Chat session not found.' });

    const triage = triageSymptoms([message]);

    await ChatMessage.create({
      sessionId: session.id,
      sender: 'user',
      message: message
    });

    const recentMessages = await ChatMessage.findAll({
      where: { sessionId: session.id },
      order: [['timestamp', 'ASC']],
      limit: 20
    });

    const messageHistory = recentMessages.map(m => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.message,
      timestamp: m.timestamp
    }));

    const aiResult = await generateChatResponse(req.user.id, message, messageHistory, healthContext);

    await ChatMessage.create({
      sessionId: session.id,
      sender: 'ai',
      message: aiResult.response
    });

    const messageCount = await ChatMessage.count({ where: { sessionId: session.id } });

    res.json({ response: aiResult.response, triage, sessionId, messageCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getChatSessions = async (req, res) => {
  try {
    const sessions = await ChatSession.findAll({
      where: { userId: req.user.id, doctorId: null },
      order: [['createdAt', 'DESC']],
      limit: 20
    });

    const sessionsWithMeta = await Promise.all(sessions.map(async (session) => {
      const messageCount = await ChatMessage.count({ where: { sessionId: session.id } });
      const lastMessage = await ChatMessage.findOne({
        where: { sessionId: session.id },
        order: [['timestamp', 'DESC']]
      });
      return {
        ...session.toJSON(),
        messageCount,
        lastMessage: lastMessage ? lastMessage.message.substring(0, 100) : null
      };
    }));

    res.json(sessionsWithMeta);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getSessionHistory = async (req, res) => {
  try {
    const session = await ChatSession.findOne({ where: { id: req.params.sessionId, userId: req.user.id } });
    if (!session) return res.status(404).json({ error: 'Session not found.' });

    const messages = await ChatMessage.findAll({
      where: { sessionId: session.id },
      order: [['timestamp', 'ASC']]
    });

    res.json({ ...session.toJSON(), messages });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.closeSession = async (req, res) => {
  try {
    await ChatSession.update(
      { resolved: true },
      { where: { id: req.params.sessionId, userId: req.user.id } }
    );
    res.json({ message: 'Session closed.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};