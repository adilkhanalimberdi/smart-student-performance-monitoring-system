package com.pm.course.backend.service.impl;

import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.RiskService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

/**
 * Re-applies the risk formula to every student after the admin changes it, from data already stored (no SDU calls).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RiskRecalculator {

	private final RiskService riskService;
	private final StudentProfileRepository studentProfileRepository;

	/**
	 * Recalculates every student whose risk was computed before, each in its own transaction and without alerts; one
	 * student's failure does not stop the others. Students never computed wait for their first complete sync.
	 *
	 * @return how many students were recalculated
	 */
	public int recalculateAfterConfigChange() {
		List<UUID> studentIds = studentProfileRepository.findUserIdsWithRiskLevel();
		int done = 0;
		for (UUID studentId : studentIds) {
			try {
				riskService.recalculate(studentId, false);
				done++;
			} catch (RuntimeException e) {
				log.warn("Risk recalculation after a config change failed for student {}", studentId, e);
			}
		}
		log.info("Risk recalculated for {} of {} students after a config change", done, studentIds.size());
		return done;
	}

}
