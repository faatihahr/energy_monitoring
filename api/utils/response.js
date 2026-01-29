// Standard response utilities
function sendJSON(res, statusCode, data) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
}

function sendError(res, statusCode, message) {
    sendJSON(res, statusCode, {
        status: 'ERROR',
        message: message,
        data: null
    });
}

module.exports = {
    sendJSON,
    sendError
};
