const { sendJSON, sendError } = require('../utils/response');
const { query } = require('../services/postgresql');
const { getQueryApi } = require('../services/influxdb');
const config = require('../../config/database');

async function getRealtimeData(req, res) {
    try {
        // Get latest data from InfluxDB
        const queryApi = getQueryApi();
        const influxQuery = `
            from(bucket: "${config.influxdb.bucket}")
            |> range(start: -1h)
            |> filter(fn: (r) => r._measurement == "energy_data")
            |> group(columns: ["panel_id"])
            |> last()
        `;
        
        const realtimeData = {};
        
        await queryApi.queryRows(influxQuery, {
            next: (row, tableMeta) => {
                const record = tableMeta.toObject(row);
                const panelId = record.panel_id;
                
                if (!realtimeData[panelId]) {
                    realtimeData[panelId] = {
                        pmCode: panelId,
                        timestamp: record._time,
                        data: {}
                    };
                }
                
                realtimeData[panelId].data[record._field] = record._value;
            },
            error: (error) => {
                throw error;
            },
            complete: async () => {
                // Get panel status from PostgreSQL
                const statusQuery = 'SELECT panel_id, online, last_seen FROM panel_status';
                const statusResult = await query(statusQuery);
                
                statusResult.rows.forEach(row => {
                    if (realtimeData[row.panel_id]) {
                        realtimeData[row.panel_id].online = row.online;
                        realtimeData[row.panel_id].lastSeen = row.last_seen;
                    }
                });
                
                // Get today's usage for each panel
                const today = new Date().toISOString().split('T')[0];
                for (const panelId of Object.keys(realtimeData)) {
                    const usageQuery = `
                        SELECT total_kwh, cost FROM daily_energy 
                        WHERE panel_id = $1 AND date = $2
                    `;
                    const usageResult = await query(usageQuery, [panelId, today]);
                    
                    if (usageResult.rows.length > 0) {
                        realtimeData[panelId].todayUsage = {
                            kwh: parseFloat(usageResult.rows[0].total_kwh),
                            cost: parseFloat(usageResult.rows[0].cost)
                        };
                    } else {
                        realtimeData[panelId].todayUsage = { kwh: 0, cost: 0 };
                    }
                }
                
                sendJSON(res, 200, {
                    status: 'OK',
                    message: 'Realtime data retrieved successfully',
                    data: Object.values(realtimeData)
                });
            }
        });
        
    } catch (error) {
        console.error('Error getting realtime data:', error);
        sendError(res, 500, 'Failed to retrieve realtime data');
    }
}

module.exports = { getRealtimeData };
