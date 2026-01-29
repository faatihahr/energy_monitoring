const { sendJSON, sendError } = require('../utils/response');
const { query } = require('../services/postgresql');

async function getYearlyData(req, res) {
    try {
        const { year } = req.params;
        
        // Get total energy usage for the year from PostgreSQL
        const dbQuery = `
            SELECT panel_id, SUM(total_kwh) as total_kwh, SUM(cost) as total_cost
            FROM daily_energy 
            WHERE date >= $1 AND date <= $2
            GROUP BY panel_id
            ORDER BY panel_id
        `;
        
        const startDate = `${year}-01-01`;
        const endDate = `${year}-12-31`;
        
        const result = await query(dbQuery, [startDate, endDate]);
        
        const yearlyData = result.rows.map(row => ({
            pmCode: row.panel_id,
            totalKwh: parseFloat(row.total_kwh),
            totalCost: parseFloat(row.total_cost)
        }));
        
        sendJSON(res, 200, {
            status: 'OK',
            message: 'Yearly data retrieved successfully',
            data: {
                year: year,
                panels: yearlyData
            }
        });
        
    } catch (error) {
        console.error('Error getting yearly data:', error);
        sendError(res, 500, 'Failed to retrieve yearly data');
    }
}

module.exports = { getYearlyData };
