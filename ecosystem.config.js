// Redis isolation: all environments share the same Redis instance but use
// separate logical databases (DB index 0 / 1 / 2) to prevent key collisions.
// All other secrets (DATABASE_URL, JWT_SECRET, etc.) stay in the server's .env file.

module.exports = {
  apps: [
    {
      name: 'logimind-backend-dev',
      cwd: '/home/ashish/logimind/development/backend',
      script: 'bin/run.js',
      instances: 1,
      exec_mode: 'cluster',
      watch: false,
      max_memory_restart: '512M',
      node_args: '--max-old-space-size=512',
      min_uptime: '10s',
      max_restarts: 10,
      env: {
        NODE_ENV: 'development',
        PORT: 3001,
        RUN_HTTP_SERVER: 'true',
        RUN_SCHEDULER: 'false',
        WARM_DMMF_ON_STARTUP: 'false',
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        AUTH_CACHE_TTL_SECONDS: '300',
        AUTH_LAST_ACTIVITY_THROTTLE_SECONDS: '300'
      }
    },
    {
      name: 'logimind-backend-staging',
      cwd: '/home/ashish/logimind/staging/backend',
      script: 'bin/run.js',
      instances: 1,
      exec_mode: 'cluster',
      watch: false,
      max_memory_restart: '512M',
      node_args: '--max-old-space-size=512',
      min_uptime: '10s',
      max_restarts: 10,
      env: {
        NODE_ENV: 'staging',
        PORT: 3002,
        RUN_HTTP_SERVER: 'true',
        RUN_SCHEDULER: 'false',
        WARM_DMMF_ON_STARTUP: 'false',
        REDIS_URL: 'redis://127.0.0.1:6379/1',
        AUTH_CACHE_TTL_SECONDS: '300',
        AUTH_LAST_ACTIVITY_THROTTLE_SECONDS: '300'
      }
    },
    {
      name: 'logimind-backend-prod-api',
      cwd: '/home/ashish/logimind/production/backend',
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
        PORT: 3000,
        RUN_HTTP_SERVER: 'true',
        RUN_SCHEDULER: 'false',
        WARM_DMMF_ON_STARTUP: 'false',
        REDIS_URL: 'redis://127.0.0.1:6379/2',
        AUTH_CACHE_TTL_SECONDS: '300',
        AUTH_LAST_ACTIVITY_THROTTLE_SECONDS: '300'
      }
    },
    {
      name: 'logimind-backend-prod-scheduler',
      cwd: '/home/ashish/logimind/production/backend',
      script: 'bin/run.js',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '512M',
      node_args: '--max-old-space-size=512',
      min_uptime: '10s',
      max_restarts: 10,
      env: {
        NODE_ENV: 'production',
        PORT: 3100,
        RUN_HTTP_SERVER: 'false',
        RUN_SCHEDULER: 'true',
        WARM_DMMF_ON_STARTUP: 'false',
        REDIS_URL: 'redis://127.0.0.1:6379/2',
        AUTH_CACHE_TTL_SECONDS: '300',
        AUTH_LAST_ACTIVITY_THROTTLE_SECONDS: '300'
      }
    }
  ]
};
