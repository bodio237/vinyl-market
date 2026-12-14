const http = require('node:http');
const app = require('./app');
const connectDB = require('./config/database');
const { initSockets } = require('./sockets');

const {
    registerNotificationListeners
} = require('./services/notification.service');

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

async function startServer() {
    try {
        await connectDB();

        const io = initSockets(server);

        registerNotificationListeners(io);

        console.log('Notification listeners initialized');

        server.listen(PORT, () => {
            console.log(`VinylMarket API running on http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Startup error:', error.message);
        process.exit(1);
    }
}

startServer();
