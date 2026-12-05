package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiDailyUsage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.UUID;

@Repository
public interface AiDailyUsageRepository extends JpaRepository<AiDailyUsage, AiDailyUsage.Key> {

	/** Questions of all users on one day, for the cap over the whole system. */
	@Query("select coalesce(sum(u.questions), 0) from AiDailyUsage u where u.id.usageDate = :day")
	long sumQuestionsOn(@Param("day") LocalDate day);

	@Modifying
	@Query("delete from AiDailyUsage u where u.id.userId = :userId")
	void deleteAllByUserId(@Param("userId") UUID userId);

}
