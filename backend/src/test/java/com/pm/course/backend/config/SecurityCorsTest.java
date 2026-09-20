package com.pm.course.backend.config;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityCorsTest {

	private SecurityConfig securityConfig;

	@BeforeEach
	void setUp() {
		securityConfig = new SecurityConfig(null, null, null, null);
		ReflectionTestUtils.setField(
				securityConfig,
				"allowedOrigins",
				List.of("http://localhost:5173", " http://localhost:3000", "https://spms.alimberdi.tech")
		);
	}

	@Test
	void corsConfigurationSource_allowsConfiguredOrigins() {
		CorsConfigurationSource source = securityConfig.corsConfigurationSource();

		MockHttpServletRequest request5173 = new MockHttpServletRequest("OPTIONS", "/auth/login");
		request5173.addHeader("Origin", "http://localhost:5173");
		request5173.addHeader("Access-Control-Request-Method", "POST");
		CorsConfiguration config5173 = source.getCorsConfiguration(request5173);
		assertThat(config5173).isNotNull();
		assertThat(config5173.checkOrigin("http://localhost:5173")).isEqualTo("http://localhost:5173");

		MockHttpServletRequest request3000 = new MockHttpServletRequest("OPTIONS", "/auth/login");
		request3000.addHeader("Origin", "http://localhost:3000");
		request3000.addHeader("Access-Control-Request-Method", "POST");
		CorsConfiguration config3000 = source.getCorsConfiguration(request3000);
		assertThat(config3000).isNotNull();
		assertThat(config3000.checkOrigin("http://localhost:3000")).isEqualTo("http://localhost:3000");

		MockHttpServletRequest requestProd = new MockHttpServletRequest("OPTIONS", "/auth/login");
		requestProd.addHeader("Origin", "https://spms.alimberdi.tech");
		requestProd.addHeader("Access-Control-Request-Method", "POST");
		CorsConfiguration configProd = source.getCorsConfiguration(requestProd);
		assertThat(configProd).isNotNull();
		assertThat(configProd.checkOrigin("https://spms.alimberdi.tech")).isEqualTo("https://spms.alimberdi.tech");

		MockHttpServletRequest requestInvalid = new MockHttpServletRequest("OPTIONS", "/auth/login");
		requestInvalid.addHeader("Origin", "https://unauthorized-domain.com");
		requestInvalid.addHeader("Access-Control-Request-Method", "POST");
		CorsConfiguration configInvalid = source.getCorsConfiguration(requestInvalid);
		assertThat(configInvalid).isNotNull();
		assertThat(configInvalid.checkOrigin("https://unauthorized-domain.com")).isNull();
	}

	@Test
	void corsConfigurationSource_allowsRequiredMethodsAndHeaders() {
		CorsConfigurationSource source = securityConfig.corsConfigurationSource();
		MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", "/auth/login");
		CorsConfiguration config = source.getCorsConfiguration(request);

		assertThat(config).isNotNull();
		assertThat(config.getAllowedMethods()).contains("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
		assertThat(config.getAllowedHeaders()).contains("*");
		assertThat(config.getAllowCredentials()).isTrue();
		assertThat(config.getMaxAge()).isEqualTo(3600L);
	}

	@Test
	void corsFilterBean_isCreatedSuccessfully() {
		assertThat(securityConfig.corsFilter()).isNotNull();
	}

}
