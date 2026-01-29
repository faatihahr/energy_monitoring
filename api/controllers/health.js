const { sendJSON, sendError } = require('../utils/response');
const { query } = require('../services/postgresql');
const { getQueryApi } = require('../services/influxdb');

async function healthCheck(req, res) {
    try {
        // Check PostgreSQL
        await query('SELECT 1');
        const postgresStatus = 'connected';
        
        // Check InfluxDB
        const queryApi = getQueryApi();
        await new Promise((resolve, reject) => {
            queryApi.queryRows('from(bucket: "_tasks") |> range(start: -1m) |> limit(n:1)', {
                next: () => {},
                error: reject,
                complete: resolve
            });
        });
        const influxStatus = 'connected';
        
        sendJSON(res, 200, {
            status: 'OK',
            message: 'All systems operational',
            data: {
                influxdb: influxStatus,
                postgresql: postgresStatus,
                timestamp: new Date().toISOString()
            }
        });
        
    } catch (error) {
        console.error('Health check error:', error);
        sendJSON(res, 503, {
            status: 'ERROR',
            message: 'System unavailable',
            data: {
                influxdb: error.message.includes('InfluxDB') ? 'disconnected' : 'connected',
                postgresql: error.message.includes('PostgreSQL') ? 'disconnected' : 'connected',
                timestamp: new Date().toISOString()
            }
        });
    }
}

module.exports = { healthCheck };
