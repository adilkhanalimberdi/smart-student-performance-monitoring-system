package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiConsent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface AiConsentRepository extends JpaRepository<AiConsent, UUID> {
}
