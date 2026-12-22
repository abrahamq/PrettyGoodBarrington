export interface OriginSettings {
    ALLOWED_ORIGINS: string;
    DEV_ORIGINS: string;
}

// The Vite dev server on port 8080, on this computer or on a device on the local network.
const DEV_GAME_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):8080$/;
const ALLOWED_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
const DEFAULT_HEADERS = 'authorization, content-type';

export function allowedOrigin(origin: string | null, settings: OriginSettings): string | null {
    if (!origin) {
        return null;
    }

    const listed = settings.ALLOWED_ORIGINS.split(',').map((entry) => entry.trim());
    if (listed.includes(origin)) {
        return origin;
    }
    return settings.DEV_ORIGINS === 'true' && DEV_GAME_ORIGIN.test(origin) ? origin : null;
}

export function preflight(request: Request, settings: OriginSettings): Response {
    const response = new Response(null, { status: 204 });
    response.headers.set('Access-Control-Allow-Methods', ALLOWED_METHODS);
    response.headers.set('Access-Control-Allow-Headers', request.headers.get('Access-Control-Request-Headers') ?? DEFAULT_HEADERS);
    response.headers.set('Access-Control-Max-Age', '7200');
    return withCors(response, request, settings);
}

export function withCors(response: Response, request: Request, settings: OriginSettings): Response {
    response.headers.set('Vary', 'Origin');

    const origin = allowedOrigin(request.headers.get('Origin'), settings);
    if (origin) {
        response.headers.set('Access-Control-Allow-Origin', origin);
    }
    return response;
}
