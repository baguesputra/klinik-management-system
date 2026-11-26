// src/app.js
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { httpLogger } from './middlewares/httpLogger.js';
import passport from './config/passport.js'; 
import { errorHandler } from './middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import patientsRoutes from './modules/patients/patients.routes.js';
import doctorsRoutes from './modules/doctors/doctors.routes.js';
import appointmentsRoutes from './modules/appointments/appointments.routes.js';
import medicinesRoutes from './modules/medicines/medicines.routes.js';
import prescriptionsRoutes from './modules/prescriptions/prescriptions.routes.js';
import billingsRoutes from './modules/billings/billings.routes.js';
import integrationsRoutes from './modules/integrations/integrations.routes.js';
import clinicalTemplatesRoutes from './modules/clinical-templates/clinicalTemplates.routes.js';
import queueDisplayRoutes from './modules/queue-display/queueDisplay.routes.js';
import { globalLimiter } from './middlewares/rateLimiter.js';
import { env } from './config/env.js';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from '../docs/swagger.js';
import redoc from 'redoc-express';
import healthRoutes from './routes/health.routes.js';

const app = express();
// Trust proxy — wajib untuk Railway/Render/platform lain di balik reverse proxy
app.set('trust proxy', 1);
// Security & utilities
app.use(helmet({
  hsts: env.NODE_ENV === 'production',
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://unpkg.com",
        "https://cdn.jsdelivr.net",
      ],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://unpkg.com",
        "https://fonts.googleapis.com",
      ],
      fontSrc: [
        "'self'",
        "https://fonts.gstatic.com",
      ],
      imgSrc: [
        "'self'",
        "data:",
        "https://unpkg.com",
      ],
      connectSrc: [
        "'self'",
        "https://unpkg.com",
      ],
      workerSrc: [
        "'self'",
        "blob:",
      ],
      upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null,
    },
  },
}));
const allowedOrigins = Array.from(
  new Set([
    env.APP_URL,
    env.FRONTEND_URL,
    ...(env.NODE_ENV === 'development'
      ? ['http://localhost:9020', 'http://127.0.0.1:9020']
      : []),
  ])
);
app.use(
  cors({
    origin: env.NODE_ENV === 'development' ? true : allowedOrigins,
    credentials: true,
  })
);
app.use(httpLogger);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize()); 

// Public TV Queue Display (dikecualikan dari globalLimiter agar SSE TV tidak kena 429)
app.use('/api/v1/public/queue-display', queueDisplayRoutes);

// Rate limiting
app.use(globalLimiter);

// Docs navigation
app.get('/docs', (req, res) => {
  res.json({
    swagger_ui: `${env.APP_URL}/api-docs`,
    redoc: `${env.APP_URL}/redoc`,
    spec_json: `${env.APP_URL}/api-docs/swagger.json`,
  });
});

// ── Static files (logo, favicon) ─────────────────────
app.use(express.static('public'));

// ── Expose swagger spec as JSON untuk ReDoc ───────────
app.get('/api-docs/swagger.json', (req, res) => {
  res.json(swaggerSpec);
});


// ── Swagger UI — untuk try out ────────────────────────
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Klinik API — Swagger UI',
  customCss: `
    .swagger-ui .topbar { display: none }
    .swagger-ui .info .title { color: #334155; font-family: system-ui }
    .swagger-ui .btn.authorize {
      background: #334155;
      border-color: #334155;
      color: white;
    }
    .swagger-ui .btn.authorize:hover { background: #1e293b }
    .swagger-ui .opblock.opblock-post .opblock-summary-method { background: #334155 }
    .swagger-ui .opblock.opblock-get .opblock-summary-method { background: #0891b2 }
    .swagger-ui .opblock.opblock-patch .opblock-summary-method { background: #64748b }
    .swagger-ui .opblock.opblock-delete .opblock-summary-method { background: #475569 }
    .swagger-ui .opblock.opblock-post { border-color: #334155 }
    .swagger-ui .opblock.opblock-get { border-color: #0891b2 }
    body { background: #f8fafc }
  `,
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    filter: true,
    deepLinking: true,
  },
}));

// ── ReDoc — untuk dokumentasi yang dibaca ────────────
app.get('/redoc', redoc({
  title: 'Klinik Management System — API Docs',
  specUrl: '/api-docs/swagger.json',
  nonce: '',
  redocOptions: {
    theme: {
      colors: {
        primary: {
          main: '#334155',
        },
        text: {
          primary: '#1e293b',
          secondary: '#64748b',
        },
        border: {
          dark: '#cbd5e1',
          light: '#f1f5f9',
        },
        responses: {
          success: {
            color: '#16a34a',
            backgroundColor: '#f0fdf4',
          },
          error: {
            color: '#dc2626',
            backgroundColor: '#fef2f2',
          },
          redirect: {
            color: '#0891b2',
            backgroundColor: '#ecfeff',
          },
          info: {
            color: '#334155',
            backgroundColor: '#f8fafc',
          },
        },
        http: {
          get: '#0891b2',
          post: '#334155',
          put: '#64748b',
          patch: '#475569',
          delete: '#94a3b8',
        },
      },
      typography: {
        fontSize: '15px',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        headings: {
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          fontWeight: '600',
        },
        code: {
          fontSize: '13px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          backgroundColor: '#f1f5f9',
          color: '#334155',
        },
      },
      sidebar: {
        width: '280px',
        backgroundColor: '#f8fafc',
        textColor: '#334155',
      },
      rightPanel: {
        backgroundColor: '#1e293b',
        textColor: '#e2e8f0',
      },
      logo: {
        gutter: '24px',
      },
    },
    hideDownloadButton: false,
    disableSearch: false,
    expandResponses: '200,201',
    sortPropsAlphabetically: false,
    showExtensions: false,
    nativeScrollbars: false,
    pathInMiddlePanel: false,
  },
}));

// API v1 Routes
const v1Router = express.Router();

v1Router.use('/auth', authRoutes);
v1Router.use('/users', usersRoutes);
v1Router.use('/patients', patientsRoutes);
v1Router.use('/doctors', doctorsRoutes);
v1Router.use('/appointments', appointmentsRoutes);
v1Router.use('/medicines', medicinesRoutes);
v1Router.use('/prescriptions', prescriptionsRoutes);
v1Router.use('/billings', billingsRoutes);
v1Router.use('/integrations', integrationsRoutes);
v1Router.use('/clinical-templates', clinicalTemplatesRoutes);

app.use('/api/v1', v1Router);

app.use('/health', healthRoutes);
// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler — harus paling bawah
app.use(errorHandler);

export default app;