const http = require('node:http');
const app = require('./app');
const connectDB = require('./config/database');
const Record = require('./models/Record');

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

async function start() {
    try {
        require('./middlewares/security').validateJwtSecret();
        await connectDB();
        await Record.init();
        await require('./models/user.model').init();

        console.log('Record indexes ready');

        server.listen(PORT, () => {
            console.log(`VinylMarket API running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Startup error:', error.message);
        process.exit(1);
    }
}

start();
