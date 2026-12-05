package com.pm.course.backend.config;

import com.pm.course.backend.integration.telegram.TelegramProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.web.config.EnableSpringDataWebSupport;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

import static org.springframework.data.web.config.EnableSpringDataWebSupport.PageSerializationMode.VIA_DTO;

@Configuration
@EnableAsync
@EnableScheduling
@EnableJpaAuditing
@EnableConfigurationProperties({SduProperties.class, AuthProperties.class, TelegramProperties.class})
@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)
public class AppConfig {
}
