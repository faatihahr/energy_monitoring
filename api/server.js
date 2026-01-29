const http = require('http');
const url = require('url');

const cors = require('./middleware/cors');
const { initConnection, close } = require('./services/postgresql');

const { healthCheck } = require('./controllers/health');
const { getRealtimeData } = require('./controllers/realtime');
const { getMonthlyData } = require('./controllers/monthly');
const { getYearlyData } = require('./controllers/yearly');
const { getPanelStatus } = require('./controllers/status');

const routes = {
    'GET /api/health': healthCheck,
    'GET /api/realtime': getRealtimeData,
    'GET /api/status': getPanelStatus,
    'GET /api/monthly/:pmCode/:year/:month': getMonthlyData,
    'GET /api/yearly/:year': getYearlyData
};

const server = http.createServer(async (req, res) => {
    try {
        cors(req, res, () => {
            
            const parsedUrl = url.parse(req.url, true);
            const pathname = parsedUrl.pathname;
            const method = req.method;
            
            console.log(`${new Date().toISOString()} - ${method} ${pathname}`);
            
            let routeKey = `${method} ${pathname}`;
            let handler = routes[routeKey];
            
            // Handle parameterized routes
            if (!handler) {
                // Check for /api/monthly/:pmCode/:year/:month
                const monthlyMatch = pathname.match(/^\/api\/monthly\/([^\/]+)\/(\d{4})\/(\d{2})$/);
                if (monthlyMatch && method === 'GET') {
                    req.params = {
                        pmCode: monthlyMatch[1],
                        year: monthlyMatch[2],
                        month: monthlyMatch[3]
                    };
                    handler = getMonthlyData;
                }
                
                // Check for /api/yearly/:year
                const yearlyMatch = pathname.match(/^\/api\/yearly\/(\d{4})$/);
                if (yearlyMatch && method === 'GET') {
                    req.params = {
                        year: yearlyMatch[1]
                    };
                    handler = getYearlyData;
                }
            }
            
            // Route not found
            if (!handler) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    status: 'ERROR',
                    message: 'Endpoint not found',
                    data: null
                }));
                return;
            }
            
            // Execute route handler
            handler(req, res);
        });
        
    } catch (error) {
        console.error('Server error:', error);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'ERROR',
            message: 'Internal server error',
            data: null
        }));
    }
});

// Start server
const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        // Initialize database connection
        await initConnection();
        
        // Start listening
        server.listen(PORT, () => {
            console.log(`Energy Monitoring API Server running on port ${PORT}`);
            console.log('\nAvailable endpoints:');
            console.log('  GET /api/health - Health check');
            console.log('  GET /api/realtime - Get realtime data for all panels');
            console.log('  GET /api/monthly/:pmCode/:year/:month - Get monthly data for specific panel');
            console.log('  GET /api/yearly/:year - Get yearly data for all panels');
            console.log('  GET /api/status - Get panel status');
        });
        
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\nShutting down API server...');
    server.close(async () => {
        await close();
        console.log('API server closed');
        process.exit(0);
    });
});

process.on('SIGTERM', async () => {
    console.log('\nShutting down API server...');
    server.close(async () => {
        await close();
        console.log('API server closed');
        process.exit(0);
    });
});

// Start the server
startServer();
