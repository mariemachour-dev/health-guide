const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'HealthGuide API',
      version: '1.0.0',
      description: 'Intelligent Medical Monitoring & Decision Support System API',
      contact: {
        name: 'HealthGuide Support',
        email: 'support@healthguide.ai'
      }
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['patient', 'doctor', 'admin'] },
            specialty: { type: 'string' },
            profilePicture: { type: 'string' }
          }
        },
        Appointment: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            date: { type: 'string', format: 'date' },
            time: { type: 'string' },
            status: { type: 'string', enum: ['upcoming', 'confirmed', 'completed', 'cancelled'] },
            doctor: { $ref: '#/components/schemas/User' },
            patient: { $ref: '#/components/schemas/User' }
          }
        },
        HealthRecord: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            type: { type: 'string', enum: ['bp', 'weight', 'glucose', 'heart_rate'] },
            systolic: { type: 'number' },
            diastolic: { type: 'number' },
            weight: { type: 'number' },
            glucoseLevel: { type: 'number' },
            heart_rate: { type: 'number' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        AIReport: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            inputType: { type: 'string', enum: ['chat', 'image', 'vitals', 'symptoms'] },
            prediction: { type: 'string' },
            riskLevel: { type: 'string', enum: ['low', 'moderate', 'high', 'critical'] },
            aiDiagnosis: { type: 'string' },
            doctorValidation: { type: 'string', enum: ['approved', 'modified', 'rejected'] }
          }
        },
        HealthAlert: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            type: { type: 'string', enum: ['bp', 'glucose', 'weight', 'heart_rate'] },
            level: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
            title: { type: 'string' },
            message: { type: 'string' },
            isRead: { type: 'boolean' }
          }
        },
        RiskPrediction: {
          type: 'object',
          properties: {
            riskLevel: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
            riskScore: { type: 'number' },
            possibleConditions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  probability: { type: 'number' }
                }
              }
            },
            advice: { type: 'array', items: { type: 'string' } }
          }
        }
      }
    },
    tags: [
      { name: 'Auth', description: 'Authentication endpoints' },
      { name: 'Health', description: 'Health data tracking' },
      { name: 'Appointments', description: 'Appointment management' },
      { name: 'AI', description: 'AI analysis and predictions' },
      { name: 'Prescriptions', description: 'Prescription management' },
      { name: 'Medications', description: 'Medication tracking' },
      { name: 'Doctor', description: 'Doctor dashboard and patient management' }
    ]
  },
  apis: ['./routes/*.js']
};

const swaggerSpec = swaggerJsdoc(options);

const setupSwagger = (app) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'HealthGuide API Documentation'
  }));
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
};

module.exports = setupSwagger;