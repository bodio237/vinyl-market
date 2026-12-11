const express = require('express');
const {
    notFound,
    errorHandler
} = require('./middlewares/errors');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok'
    });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
