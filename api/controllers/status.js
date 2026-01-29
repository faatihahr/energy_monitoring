const { sendJSON, sendError } = require('../utils/response');
const { query } = require('../services/postgresql');

async function getPanelStatus(req, res) {
    try {
        const statusQuery = `
            SELECT panel_id, online, last_seen 
            FROM panel_status 
            ORDER BY panel_id
        `;
        
        const result = await query(statusQuery);
        
        const panelStatus = result.rows.map(row => ({
            pmCode: row.panel_id,
            online: row.online,
            lastSeen: row.last_seen
        }));
        
        sendJSON(res, 200, {
            status: 'OK',
            message: 'Panel status retrieved successfully',
            data: panelStatus
        });
        
    } catch (error) {
        console.error('Error getting panel status:', error);
        sendError(res, 500, 'Failed to retrieve panel status');
    }
}

module.exports = { getPanelStatus };
