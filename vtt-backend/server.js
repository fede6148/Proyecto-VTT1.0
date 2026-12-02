const env = require('./src/config/env');
const http = require('http');
const app  = require('./src/app');
const { initSocket } = require('./src/config/socket');
const { connect }    = require('./src/config/db');

const server = http.createServer(app);
initSocket(server);

connect().then(() => {
  server.listen(env.PORT, () => {
    console.log('[server] VTT backend running on port', env.PORT, '(' + env.NODE_ENV + ')');
  });
}).catch(err => {
  console.error('DB connection failed:', err.message);
  process.exit(1);
});