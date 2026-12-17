const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');
require('./docs/chat.openapi').registerChatDocs(openapi);

const authRoutes = require('./routes/auth.routes');
const recordRoutes = require('./routes/record.routes');
const offerRoutes = require('./routes/offer.routes');
const media = require('./controllers/record.media.controller');
const { notFound, errorHandler } = require('./middlewares/errors');

const app = express();
const { securityHeaders, createAuthLimiter } = require('./middlewares/security');

app.disable('x-powered-by');
app.use(securityHeaders());
app.post(['/api/auth/register', '/api/auth/login'], createAuthLimiter());

app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.get('/api-docs.json', (req, res) => {
    res.json(openapi);
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));

app.get('/uploads/:filename', media.getCover);

app.use('/api/auth/refresh', require('./middlewares/security').createAuthLimiter());
app.use('/api/auth', authRoutes);
app.use('/api', offerRoutes);
app.use('/api/records', recordRoutes);

// Routers contributed by Danielle. Keep before the final 404 handler.
const notificationRoutes = require('./routes/notification.routes');
app.use('/api/notifications', notificationRoutes);

app.use('/api/wishlist', require('./routes/wishlist.routes'));

app.use('/api/admin', require('./routes/admin.routes'));

app.use('/api/chats', require('./routes/chat.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
