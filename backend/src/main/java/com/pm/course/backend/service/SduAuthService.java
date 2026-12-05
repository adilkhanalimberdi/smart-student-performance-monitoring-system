package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.AuthResponse;

import java.util.UUID;

/**
 * "Sign in with SDU": OAuth 2.0 Authorization Code + PKCE against SDU Platform.
 */
public interface SduAuthService {

	/**
	 * @param authorizeUrl   where to send the browser
	 * @param browserBinding random value to store in an HttpOnly cookie; the callback must present it
	 */
	record AuthorizationStart(String authorizeUrl, String browserBinding) {}

	AuthorizationStart startAuthorization();

	/**
	 * Validates the attempt, exchanges the code and signs the student in.
	 *
	 * @return the SPA URL to redirect to, carrying either a one-time login code or an error code
	 */
	String handleCallback(String state, String code, String error, String browserBinding);

	/**
	 * Trades the one-time login code from the callback redirect for our own JWT pair.
	 */
	AuthResponse exchangeLoginCode(String loginCode);

	/**
	 * Revokes the SDU token and forgets it locally. Synced data stays.
	 */
	void disconnect(UUID studentId);

	/**
	 * Revokes an SDU access token (as stored, encrypted) on a background thread, for an account that is already
	 * deleted; a failure is only logged, SDU drops the token when it expires.
	 */
	void revokeInBackground(String accessTokenEnc);

}
