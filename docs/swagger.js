const swaggerJsDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const normalizeBasePath = (value = '') => {
    if (!value) return '';
    const trimmed = String(value).trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

const resolveBasePath = (req) => {
    const forwardedPrefix = req?.headers?.['x-forwarded-prefix'];
    const configuredBasePath = process.env.SWAGGER_BASE_PATH || process.env.API_BASE_PATH;

    if (forwardedPrefix) {
        return normalizeBasePath(forwardedPrefix);
    }

    if (configuredBasePath) {
        return normalizeBasePath(configuredBasePath);
    }

    const reqUrl = req?.originalUrl || req?.baseUrl || req?.url || '';
    if (reqUrl.includes('/fom-api')) {
        return '/fom-api';
    }

    const referer = req?.headers?.referer || req?.headers?.origin || '';
    if (referer.includes('/fom-api')) {
        return '/fom-api';
    }

    const forwardedUri = req?.headers?.['x-forwarded-uri'] || req?.headers?.['x-original-uri'] || '';
    if (forwardedUri.includes('/fom-api')) {
        return '/fom-api';
    }

    const env = process.env.NODE_ENV;
    if (env === 'local' || !env) {
        return '';
    }

    return '/fom-api';
};

const getServerUrl = (req) => {
    if (req) {
        const referer = req.headers?.referer || req.headers?.origin;
        if (referer) {
            try {
                const parsedUrl = new URL(referer);
                if (['http:', 'https:'].includes(parsedUrl.protocol) && parsedUrl.origin !== 'null') {
                    const basePath = resolveBasePath(req);
                    return `${parsedUrl.origin}${basePath}`;
                }
            } catch (e) {
                // Ignore parse errors
            }
        }

        let forwardedProto = req.headers?.['x-forwarded-proto'];
        if (forwardedProto && typeof forwardedProto === 'string') {
            forwardedProto = forwardedProto.split(',')[0].trim();
        }
        let protocol = String(forwardedProto || req.protocol || 'http').toLowerCase().trim();
        if (protocol !== 'https' && protocol !== 'http') {
            protocol = 'http';
        }
        const host = req.get ? req.get('host') : req.headers?.host;
        const basePath = resolveBasePath(req);

        if (host) {
            return `${protocol}://${host}${basePath}`;
        }
    }

    return `http://localhost:5017`;
};

const buildSwaggerOptions = (req) => {
    const basePath = resolveBasePath(req);
    const relativeServerUrl = basePath || '/';
    const serverUrl = getServerUrl(req);

    return {
        definition: {
            openapi: '3.0.0',
            info: {
                title: 'FOM-B API',
                version: '1.0.0',
                description: 'API documentation for FOM Backend',
            },
            servers: [
                {
                    url: relativeServerUrl,
                    description: 'Relative Path (Current Origin & Base Path)',
                },
                {
                    url: serverUrl,
                    description: 'Absolute Environment URL',
                },
            ],
        components: {
            securitySchemes: {
                TokenAuth: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'Authorization',
                    description: 'Enter your token directly, no "Bearer " prefix needed',
                },
                CompanyHeader: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'company',
                    description: 'Enter your company code or ID here, for example: 80-logistic',
                },
                RoleHeader: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'role',
                    description: 'Enter the active role ID here when the API requires role-scoped access.',
                },
                BranchHeader: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'branch',
                    description: 'Enter the active branch ID here when the API requires branch-scoped access.',
                },
            },
        },
        security: [
            { TokenAuth: [] },
            { CompanyHeader: [] },
            { RoleHeader: [] },
            { BranchHeader: [] },
        ],
    },
    apis: ['./app/**/*.js'],
    };
};

const swaggerUiOptions = {
    swaggerOptions: {
        defaultModelsExpandDepth: -1,
        docExpansion: 'list',
        filter: true,
        showRequestHeaders: true,
    },
    customSiteTitle: 'FOM-B API Documentation',
};

const getSwaggerDocs = (req) => swaggerJsDoc(buildSwaggerOptions(req));

module.exports = { getSwaggerDocs, swaggerUi, swaggerUiOptions };
