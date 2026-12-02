// PM2 Configuration for single environment deployment of fom-backend
const path = require('path');

module.exports = {
  apps: [
    {
      name: 'fom-backend',
      cwd: __dirname,
      script: 'bin/run.js',
      instances: 1,
      exec_mode: 'cluster',
      watch: false,
      max_memory_restart: '1G',
      node_args: '--max-old-space-size=1024',
      min_uptime: '10s',
      max_restarts: 10,
      env: {
        NODE_ENV: 'production',
        PORT: 5017,
        RUN_HTTP_SERVER: 'true',
        RUN_SCHEDULER: 'true',
        WARM_DMMF_ON_STARTUP: 'false',
        REDIS_URL: 'redis://127.0.0.1:6379/3',
        AUTH_CACHE_TTL_SECONDS: '300',
        AUTH_LAST_ACTIVITY_THROTTLE_SECONDS: '300'
      }
    }
  ]
};
