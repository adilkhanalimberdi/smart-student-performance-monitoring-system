package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.entity.AiInsight;
import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * The AI insight panel of an advisor's student page (US18).
 *
 * @param isEnabled    insights are on; when false the panel is hidden
 * @param isGenerating a new insight is being written right now
 * @param isStale      the score or level is no longer the one the insight explains
 * @param hasFailed    the last attempt produced no insight (the provider failed or the answer was unusable)
 * @param insight      the latest insight, or null when there is none
 */
public record AdvisorInsightResponse(boolean isEnabled, boolean isGenerating, boolean isStale, boolean hasFailed,
									 Insight insight) {

	/**
	 * @param summary          why the student is at this risk, main factor first
	 * @param nextStep         one action for the advisor
	 * @param mainFactor       ABSENCE, CURRENT_GRADE or GPA
	 * @param sourceRiskScore  the score it explains
	 * @param sourceRiskLevel  the level it explains
	 * @param generatedAt      when it was written
	 */
	public record Insight(String summary, String nextStep, String mainFactor, BigDecimal sourceRiskScore,
						  RiskLevel sourceRiskLevel, Instant generatedAt) {

		public static Insight from(AiInsight insight) {
			return new Insight(insight.getSummaryText(), insight.getRecommendationText(), insight.getMainFactor(),
					insight.getSourceRiskScore(), insight.getSourceRiskLevel(), insight.getGeneratedAt());
		}
	}

}
