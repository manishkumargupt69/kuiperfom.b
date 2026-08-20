require('dotenv').config();

module.exports ={
    nodeEnv: process.env.NODE_ENV,
    isDev: process.env.NODE_ENV === 'development',
    connectionString: process.env.DATABASE_URL || process.env.postgress_URI,
    jwtSecret: process.env.JWT_SECRET,
    passwordKey: process.env.PASSWORD_KEY,
    bucketName: process.env.GCS_BUCKET_NAME || process.env.BUCKET_NAME,
    port: process.env.PORT || 5013
}
