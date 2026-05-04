import swaggerJsdoc from 'swagger-jsdoc';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Taysir Auth API',
      version: '1.0.0',
      description: 'Authentication API with JWT, OAuth2, and 2FA support',
    },
    servers: [
      {
        url: process.env.API_URL || 'http://localhost:3000',
        description:
          process.env.NODE_ENV === 'production' ? 'Production' : 'Development',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token in Authorization header (Bearer <token>)',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'User ID (MongoDB ObjectId)' },
            email: {
              type: 'string',
              format: 'email',
              description: 'User email address',
            },
            name: { type: 'string', description: 'User full name' },
            role: {
              type: 'string',
              enum: ['user', 'admin'],
              description: 'User role',
            },
            twoFactorEnabled: {
              type: 'boolean',
              description: 'Whether 2FA is enabled',
            },
            isEmailVerified: {
              type: 'boolean',
              description: 'Whether email is verified',
            },
          },
          required: [
            'id',
            'email',
            'name',
            'role',
            'isEmailVerified',
            'twoFactorEnabled',
          ],
        },
        RegisterRequest: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
            name: { type: 'string', minLength: 3 },
          },
          required: ['email', 'password', 'name'],
        },
        LoginRequest: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
            twoFactorCode: {
              type: 'string',
              pattern: '^\\d{6}$',
              description: 'Optional 6-digit 2FA code',
            },
          },
          required: ['email', 'password'],
        },
        AuthResponse: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            accessToken: {
              type: 'string',
              description: 'JWT access token (15 minutes validity)',
            },
            user: { $ref: '#/components/schemas/User' },
          },
          required: ['message', 'accessToken', 'user'],
        },
        TokenRefreshResponse: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            accessToken: { type: 'string' },
          },
          required: ['message', 'accessToken'],
        },
        MessageResponse: {
          type: 'object',
          properties: {
            message: { type: 'string' },
          },
          required: ['message'],
        },
        TwoFASetupResponse: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            otpAuthUri: {
              type: 'string',
              description: 'OTP Auth URI for QR code generation',
            },
          },
          required: ['message', 'otpAuthUri'],
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            statusCode: { type: 'number' },
            fieldErrors: { type: 'object', additionalProperties: true },
          },
          required: ['message', 'statusCode'],
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
};

export const specs = swaggerJsdoc(options);
