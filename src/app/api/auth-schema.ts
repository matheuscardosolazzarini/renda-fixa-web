export interface paths {
    "/api/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["RegisterRequest"];
                    "application/*+json": components["schemas"]["RegisterRequest"];
                };
            };
            responses: {
                /** @description Created */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Payload Too Large */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
                /** @description Unsupported Media Type */
                415: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["LoginRequest"];
                    "application/*+json": components["schemas"]["LoginRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Payload Too Large */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
                /** @description Unsupported Media Type */
                415: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfAuthResponse"];
                        "application/json": components["schemas"]["ApiResponseOfAuthResponse"];
                        "text/json": components["schemas"]["ApiResponseOfAuthResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ApiResponseOfObject"];
                        "application/json": components["schemas"]["ApiResponseOfObject"];
                        "text/json": components["schemas"]["ApiResponseOfObject"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/.well-known/jwks.json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ApiResponseOfAuthResponse: {
            /** Format: int32 */
            statusCode?: number | string;
            success?: boolean;
            message?: null | string;
            data?: components["schemas"]["AuthResponse"];
            fields?: null | string[];
        };
        ApiResponseOfObject: {
            /** Format: int32 */
            statusCode?: number | string;
            success?: boolean;
            message?: null | string;
            data?: unknown;
            fields?: null | string[];
        };
        AuthResponse: {
            accessToken: string;
            /** Format: date-time */
            expiresAt: string;
            user: components["schemas"]["UserResponse"];
        };
        LoginRequest: {
            email: null | string;
            password: null | string;
        };
        RegisterRequest: {
            email: null | string;
            password: null | string;
        };
        UserResponse: {
            /** Format: uuid */
            id: string;
            email: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
