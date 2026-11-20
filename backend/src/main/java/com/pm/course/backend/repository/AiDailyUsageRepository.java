package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiDailyUsage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AiDailyUsageRepository extends JpaRepository<AiDailyUsage, AiDailyUsage.Key> {
}
