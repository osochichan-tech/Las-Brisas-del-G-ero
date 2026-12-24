export type OAuthPopupMessage = { type: "OAUTH_TOKEN_SUCCESS"; token: string } | { type: "OAUTH_ERROR"; error: { code: string; message: string; details?: string } };
