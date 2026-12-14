const express = require('express');
const {
    notFound,
    errorHandler
} = require('./middlewares/errors');

const authRoutes = require('./routes/auth.routes');

const notificationRoutes = require('./routes/notification.routes');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok'
    });
});

app.use('/api/auth', authRoutes);

app.use('/api/notifications', notificationRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

