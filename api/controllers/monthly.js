const { sendJSON, sendError } = require('../utils/response');
const { query } = require('../services/postgresql');

async function getMonthlyData(req, res) {
    try {
        const { pmCode, year, month } = req.params;
        
        // Validate month format
        const monthNum = parseInt(month);
        if (monthNum < 1 || monthNum > 12) {
            return sendError(res, 400, 'Invalid month. Must be between 01 and 12');
        }
        
        // Get daily energy data from PostgreSQL for the specified month
        const startDate = `${year}-${month.padStart(2, '0')}-01`;
        const endDate = `${year}-${month.padStart(2, '0')}-31`;
        
        const dbQuery = `
            SELECT date, total_kwh, cost 
            FROM daily_energy 
            WHERE panel_id = $1 
            AND date >= $2 
            AND date <= $3
            ORDER BY date
        `;
        
        const result = await query(dbQuery, [pmCode, startDate, endDate]);
        
        const dailyData = {
            date: [],
            energy: [],
            cost: []
        };
        
        result.rows.forEach(row => {
            dailyData.date.push(row.date);
            dailyData.energy.push(parseFloat(row.total_kwh));
            dailyData.cost.push(parseFloat(row.cost));
        });
        
        sendJSON(res, 200, {
            status: 'OK',
            message: '',
            data: {
                pmCode: pmCode,
                year: year,
                month: month,
                date: dailyData.date,
                energy: dailyData.energy,
                cost: dailyData.cost
            }
        });
        
    } catch (error) {
        console.error('Error getting monthly data:', error);
        sendError(res, 500, 'Failed to retrieve monthly data');
    }
}

module.exports = { getMonthlyData };
