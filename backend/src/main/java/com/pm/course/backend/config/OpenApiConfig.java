package com.pm.course.backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The API description behind Swagger UI (US1). Served only where springdoc is enabled, the dev profile (D17).
 */
@Configuration
public class OpenApiConfig {

	private static final String BEARER = "bearer";

	@Bean
	public OpenAPI sspmsOpenApi() {
		return new OpenAPI()
				.info(new Info()
						.title("SSPMS API")
						.version("v1")
						.description("Smart Student Performance Monitoring System. Every response is wrapped as "
								+ "{success, data}; errors as {statusCode, message} with an optional code. Sign in with POST /auth/login (staff) or SDU "
								+ "(students), then use Authorize with the access token."))
				.components(new Components().addSecuritySchemes(BEARER,
						new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
				.addSecurityItem(new SecurityRequirement().addList(BEARER));
	}

}
