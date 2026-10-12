package com.pm.course.backend.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Enables the explicitly requested demonstration mode without contacting SDU. */
@Configuration
@ConditionalOnProperty(name = "app.demo.enabled", havingValue = "true")
@EnableScheduling
public class DemoStudentConfiguration {
}
