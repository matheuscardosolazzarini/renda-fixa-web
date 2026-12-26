export interface paths {
    "/api/Assets": {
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
                    content: {
                        "text/plain": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["AssetResponseIEnumerableApiResponse"];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CreateAssetRequest"];
                    "text/json": components["schemas"]["CreateAssetRequest"];
                    "application/*+json": components["schemas"]["CreateAssetRequest"];
                };
            };
            responses: {
                /** @description Created */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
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
    "/api/Assets/{id}": {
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
                path: {
                    id: string;
                };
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
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
            };
        };
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["UpdateAssetRequest"];
                    "text/json": components["schemas"]["UpdateAssetRequest"];
                    "application/*+json": components["schemas"]["UpdateAssetRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetResponseApiResponse"];
                        "application/json": components["schemas"]["AssetResponseApiResponse"];
                        "text/json": components["schemas"]["AssetResponseApiResponse"];
                    };
                };
            };
        };
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ObjectApiResponse"];
                        "application/json": components["schemas"]["ObjectApiResponse"];
                        "text/json": components["schemas"]["ObjectApiResponse"];
                    };
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/Assets/{id}/projection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    referenceDate?: string;
                };
                header?: never;
                path: {
                    id: string;
                };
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
                        "text/plain": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["AssetProjectionResponseApiResponse"];
                    };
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
    "/api/Indexes/{indexType}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    from: string;
                    to: string;
                };
                header?: never;
                path: {
                    indexType: components["schemas"]["IndexType"];
                };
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
                        "text/plain": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["IndexRateResponseIEnumerableApiResponse"];
                    };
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
    "/api/Indexes/{indexType}/accumulated": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    from: string;
                    to: string;
                };
                header?: never;
                path: {
                    indexType: components["schemas"]["IndexType"];
                };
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
                        "text/plain": components["schemas"]["IndexAccumulationResponseApiResponse"];
                        "application/json": components["schemas"]["IndexAccumulationResponseApiResponse"];
                        "text/json": components["schemas"]["IndexAccumulationResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["IndexAccumulationResponseApiResponse"];
                        "application/json": components["schemas"]["IndexAccumulationResponseApiResponse"];
                        "text/json": components["schemas"]["IndexAccumulationResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["IndexAccumulationResponseApiResponse"];
                        "application/json": components["schemas"]["IndexAccumulationResponseApiResponse"];
                        "text/json": components["schemas"]["IndexAccumulationResponseApiResponse"];
                    };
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
    "/api/Indexes/{indexType}/monthly": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    from: string;
                    to: string;
                };
                header?: never;
                path: {
                    indexType: components["schemas"]["IndexType"];
                };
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
                        "text/plain": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                        "application/json": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                        "text/json": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                        "application/json": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                        "text/json": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                        "application/json": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                        "text/json": components["schemas"]["IndexMonthlyVariationResponseApiResponse"];
                    };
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
    "/api/Portfolio/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    referenceDate?: string;
                };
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
                        "text/plain": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "application/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "text/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "application/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "text/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "application/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "text/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "application/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "text/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "application/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "text/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "application/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                        "text/json": components["schemas"]["PortfolioSummaryResponseApiResponse"];
                    };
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
    "/api/Positions": {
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
                    content: {
                        "text/plain": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "application/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                        "text/json": components["schemas"]["PositionResponseIEnumerableApiResponse"];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CreatePositionRequest"];
                    "text/json": components["schemas"]["CreatePositionRequest"];
                    "application/*+json": components["schemas"]["CreatePositionRequest"];
                };
            };
            responses: {
                /** @description Created */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
                    };
                };
                /** @description Conflict */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionResponseApiResponse"];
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
    "/api/Positions/{id}/projection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    referenceDate?: string;
                };
                header?: never;
                path: {
                    id: string;
                };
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
                        "text/plain": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                    };
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                    };
                };
                /** @description Too Many Requests */
                429: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                    };
                };
                /** @description Service Unavailable */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "application/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                        "text/json": components["schemas"]["PositionProjectionResponseApiResponse"];
                    };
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
        AssetProjectionResponse: {
            /** Format: uuid */
            assetId?: string;
            /** Format: double */
            totalInvestedAmount?: number;
            /** Format: double */
            totalGrossAmount?: number;
            /** Format: double */
            totalGrossYield?: number;
            /** Format: double */
            totalTaxAmount?: number;
            /** Format: double */
            totalIofAmount?: number;
            /** Format: double */
            totalNetAmount?: number;
            /** Format: int32 */
            positionCount?: number;
            /** Format: date */
            referenceDate?: string;
            positions?: components["schemas"]["PositionProjectionResponse"][] | null;
            /** Format: double */
            totalNetYield?: number;
        };
        AssetProjectionResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["AssetProjectionResponse"];
            readonly fields?: string[] | null;
        };
        AssetResponse: {
            /** Format: uuid */
            id?: string;
            name?: string | null;
            issuer?: string | null;
            assetType?: string | null;
            indexType?: string | null;
            /** Format: double */
            rate?: number;
            /** Format: date */
            issueDate?: string;
            /** Format: date */
            maturityDate?: string;
        };
        AssetResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["AssetResponse"];
            readonly fields?: string[] | null;
        };
        AssetResponseIEnumerableApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            readonly data?: components["schemas"]["AssetResponse"][] | null;
            readonly fields?: string[] | null;
        };
        AssetSummaryResponse: {
            /** Format: uuid */
            assetId?: string;
            /** Format: int32 */
            positionCount?: number;
            /** Format: double */
            totalInvestedAmount?: number;
            /** Format: double */
            totalGrossAmount?: number;
            /** Format: double */
            totalGrossYield?: number;
            /** Format: double */
            totalTaxAmount?: number;
            /** Format: double */
            totalIofAmount?: number;
            /** Format: double */
            totalNetAmount?: number;
            /** Format: double */
            totalNetYield?: number;
        };
        /** @enum {string} */
        AssetType: "Cdb" | "Lci" | "Lca" | "TreasuryBond";
        AssetTypeSummaryResponse: {
            assetType?: components["schemas"]["AssetType"];
            /** Format: int32 */
            positionCount?: number;
            /** Format: double */
            totalInvestedAmount?: number;
            /** Format: double */
            totalNetAmount?: number;
            /** Format: double */
            percentage?: number;
        };
        CreateAssetRequest: {
            name?: string | null;
            issuer?: string | null;
            assetType?: string | null;
            indexType?: string | null;
            /** Format: double */
            rate?: number;
            /** Format: date */
            issueDate?: string;
            /** Format: date */
            maturityDate?: string;
        };
        CreatePositionRequest: {
            /** Format: uuid */
            assetId?: string;
            /** Format: double */
            investedAmount?: number;
            /** Format: date */
            applicationDate?: string;
        };
        IndexAccumulationResponse: {
            indexType?: components["schemas"]["IndexType"];
            /** Format: date */
            from?: string;
            /** Format: date */
            to?: string;
            /** Format: date */
            effectiveTo?: string;
            /** Format: double */
            accumulatedPercentage?: number;
        };
        IndexAccumulationResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["IndexAccumulationResponse"];
            readonly fields?: string[] | null;
        };
        IndexMonthlyItemResponse: {
            /** Format: date */
            month?: string;
            /** Format: date */
            from?: string;
            /** Format: date */
            effectiveTo?: string;
            /** Format: double */
            variationPercentage?: number;
            isPartial?: boolean;
        };
        IndexMonthlyVariationResponse: {
            indexType?: components["schemas"]["IndexType"];
            /** Format: date */
            from?: string;
            /** Format: date */
            to?: string;
            /** Format: date */
            effectiveTo?: string | null;
            months?: components["schemas"]["IndexMonthlyItemResponse"][] | null;
        };
        IndexMonthlyVariationResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["IndexMonthlyVariationResponse"];
            readonly fields?: string[] | null;
        };
        IndexRateResponse: {
            indexType?: components["schemas"]["IndexType"];
            /** Format: date */
            referenceDate?: string;
            /** Format: double */
            value?: number;
        };
        IndexRateResponseIEnumerableApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            readonly data?: components["schemas"]["IndexRateResponse"][] | null;
            readonly fields?: string[] | null;
        };
        /** @enum {string} */
        IndexType: "PreFixed" | "Cdi" | "Ipca";
        ObjectApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            readonly data?: unknown;
            readonly fields?: string[] | null;
        };
        PortfolioPositionResponse: {
            projection?: components["schemas"]["PositionProjectionResponse"];
            asset?: components["schemas"]["AssetResponse"];
        };
        PortfolioSummaryResponse: {
            /** Format: double */
            totalInvestedAmount?: number;
            /** Format: double */
            totalGrossAmount?: number;
            /** Format: double */
            totalGrossYield?: number;
            /** Format: double */
            totalTaxAmount?: number;
            /** Format: double */
            totalIofAmount?: number;
            /** Format: double */
            totalNetAmount?: number;
            /** Format: int32 */
            positionCount?: number;
            byAssetType?: components["schemas"]["AssetTypeSummaryResponse"][] | null;
            /** Format: date */
            referenceDate?: string;
            positions?: components["schemas"]["PortfolioPositionResponse"][] | null;
            isProjected?: boolean;
            /** Format: double */
            totalNetYield?: number;
            byAsset?: components["schemas"]["AssetSummaryResponse"][] | null;
        };
        PortfolioSummaryResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["PortfolioSummaryResponse"];
            readonly fields?: string[] | null;
        };
        PositionProjectionResponse: {
            /** Format: uuid */
            positionId?: string;
            /** Format: uuid */
            assetId?: string;
            /** Format: double */
            investedAmount?: number;
            /** Format: double */
            grossAmount?: number;
            /** Format: double */
            grossYield?: number;
            /** Format: double */
            taxRate?: number;
            /** Format: double */
            taxAmount?: number;
            /** Format: double */
            netAmount?: number;
            /** Format: int32 */
            elapsedDays?: number;
            /** Format: int32 */
            businessDays?: number;
            /** Format: double */
            iofRate?: number;
            /** Format: double */
            iofAmount?: number;
            isEstimated?: boolean;
            /** Format: date */
            referenceDate?: string;
            /** Format: date */
            applicationDate?: string;
            isProjected?: boolean;
            /** Format: double */
            netYield?: number;
            /** Format: double */
            nextTaxRate?: number | null;
            /** Format: date */
            nextTaxRateDate?: string | null;
            /** Format: date */
            iofFreeDate?: string | null;
        };
        PositionProjectionResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["PositionProjectionResponse"];
            readonly fields?: string[] | null;
        };
        PositionResponse: {
            /** Format: uuid */
            id?: string;
            /** Format: uuid */
            assetId?: string;
            /** Format: double */
            investedAmount?: number;
            /** Format: date */
            applicationDate?: string;
        };
        PositionResponseApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            data?: components["schemas"]["PositionResponse"];
            readonly fields?: string[] | null;
        };
        PositionResponseIEnumerableApiResponse: {
            /** Format: int32 */
            readonly statusCode?: number;
            readonly success?: boolean;
            readonly message?: string | null;
            readonly data?: components["schemas"]["PositionResponse"][] | null;
            readonly fields?: string[] | null;
        };
        UpdateAssetRequest: {
            name?: string | null;
            issuer?: string | null;
            /** Format: double */
            rate?: number;
            /** Format: date */
            issueDate?: string;
            /** Format: date */
            maturityDate?: string;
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
