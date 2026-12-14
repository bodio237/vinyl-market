const express = require('express');
const {
    notFound,
    errorHandler
} = require('./middlewares/errors');

const authRoutes = require('./routes/auth.routes');

const notificationRoutes = require('./routes/notification.routes');

const helmet = require('helmet');
const app = express();
app.use(helmet());

app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok'
    });
});

app.use('/api/auth', authRoutes);

app.use('/api/notifications', notificationRoutes);

app.use('/api/wishlist', require('./routes/wishlist.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use(notFound);
app.use(errorHandler);

module.exports = app;



