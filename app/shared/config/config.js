require('dotenv').config();

module.exports = {
    nodeEnv: process.env.NODE_ENV,
    isDev: process.env.NODE_ENV === 'development',
    connectionString: process.env.DATABASE_URL || process.env.postgress_URI,
    jwtSecret: process.env.JWT_SECRET,
    passwordKey: process.env.PASSWORD_KEY,
    port: process.env.PORT || 5017
};
