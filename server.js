const http = require('node:http');
const app = require('./app');
const connectDB = require('./config/database');
const { initSockets } = require('./sockets');

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

async function startServer() {
    try {
        await connectDB();

        initSockets(server);

        server.listen(PORT, () => {
            console.log(`VinylMarket API running on http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Startup error:', error.message);
        process.exit(1);
    }
}

startServer();
