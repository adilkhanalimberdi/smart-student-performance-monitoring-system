package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.entity.SduSyncDataset;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.util.PageRequests;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;
import java.util.UUID;

/** Filters of the student lists (US16, admin Students), all evaluated in the database. */
public final class StudentProfileSpecifications {

	private StudentProfileSpecifications() {
	}

	/** Loads the user and advisor with the page (to-one joins, so no row multiplication); skipped for the count. */
	public static Specification<StudentProfile> fetchUserAndAdvisor() {
		return (root, query, cb) -> {
			if (query != null && query.getResultType() != Long.class && query.getResultType() != long.class) {
				root.fetch("user", JoinType.INNER);
				root.fetch("advisor", JoinType.LEFT);
			}
			return null;
		};
	}

	public static Specification<StudentProfile> advisedBy(UUID advisorId) {
		return (root, query, cb) -> cb.equal(root.get("advisor").get("id"), advisorId);
	}

	public static Specification<StudentProfile> hasAdvisor(Boolean hasAdvisor) {
		if (hasAdvisor == null) {
			return null;
		}
		return (root, query, cb) -> hasAdvisor ? cb.isNotNull(root.get("advisor")) : cb.isNull(root.get("advisor"));
	}

	/** Name, SDU student id or program contains the search text, ignoring case. */
	public static Specification<StudentProfile> matches(String search) {
		String pattern = PageRequests.likePattern(search);
		if (pattern == null) {
			return null;
		}
		return (root, query, cb) -> cb.or(
				cb.like(cb.lower(root.get("user").get("fullName")), pattern, '\\'),
				cb.like(cb.lower(root.get("user").get("sduStudentId")), pattern, '\\'),
				cb.like(cb.lower(root.get("program")), pattern, '\\'));
	}

	public static Specification<StudentProfile> atLevel(RiskLevel level) {
		return level == null ? null : (root, query, cb) -> cb.equal(root.get("riskLevel"), level);
	}

	/** The SDU connection does not work or a dataset failed in its last sync, so the data may be old. */
	public static Specification<StudentProfile> withStaleData(Instant now) {
		return (root, query, cb) -> {
			Subquery<UUID> failed = query.subquery(UUID.class);
			Root<SduSyncDataset> dataset = failed.from(SduSyncDataset.class);
			failed.select(dataset.get("id").get("studentId")).where(
					cb.equal(dataset.get("id").get("studentId"), root.get("userId")),
					cb.isNotNull(dataset.get("errorCode")));
			return cb.or(cb.exists(failed), cb.not(cb.exists(usableConnection(root, query, cb, now))));
		};
	}

	/** Connected, with SDU access ending within the reminder window: the same students the overview counts. */
	public static Specification<StudentProfile> withAccessEndingSoon(Instant now) {
		return (root, query, cb) -> {
			Subquery<UUID> connection = query.subquery(UUID.class);
			Root<SduConnection> c = connection.from(SduConnection.class);
			connection.select(c.get("userId")).where(
					cb.equal(c.get("userId"), root.get("userId")),
					cb.equal(c.get("status"), SduConnectionStatus.CONNECTED),
					cb.between(c.get("expiresAt"), now, now.plus(SduConnection.EXPIRES_SOON_WINDOW)));
			return cb.exists(connection);
		};
	}

	/** The last sync failed: the same students the overview counts. */
	public static Specification<StudentProfile> withFailedLastSync() {
		return (root, query, cb) -> {
			Subquery<UUID> connection = query.subquery(UUID.class);
			Root<SduConnection> c = connection.from(SduConnection.class);
			connection.select(c.get("userId")).where(
					cb.equal(c.get("userId"), root.get("userId")),
					cb.equal(c.get("lastSyncStatus"), SyncStatus.FAILED));
			return cb.exists(connection);
		};
	}

	/** Has a connection with this status; {@code null} status means no connection at all. */
	public static Specification<StudentProfile> withConnectionStatus(SduConnectionStatus status, boolean isNeverConnected) {
		if (status == null && !isNeverConnected) {
			return null;
		}
		return (root, query, cb) -> {
			Subquery<UUID> connection = query.subquery(UUID.class);
			Root<SduConnection> c = connection.from(SduConnection.class);
			connection.select(c.get("userId")).where(
					cb.equal(c.get("userId"), root.get("userId")),
					isNeverConnected ? cb.conjunction() : cb.equal(c.get("status"), status));
			return isNeverConnected ? cb.not(cb.exists(connection)) : cb.exists(connection);
		};
	}

	// Same rule as SduConnection.isUsable
	private static Subquery<UUID> usableConnection(Root<StudentProfile> root, jakarta.persistence.criteria.CriteriaQuery<?> query,
												   jakarta.persistence.criteria.CriteriaBuilder cb, Instant now) {
		Subquery<UUID> usable = query.subquery(UUID.class);
		Root<SduConnection> c = usable.from(SduConnection.class);
		usable.select(c.get("userId")).where(
				cb.equal(c.get("userId"), root.get("userId")),
				cb.equal(c.get("status"), SduConnectionStatus.CONNECTED),
				cb.isNotNull(c.get("accessTokenEnc")),
				cb.or(cb.isNull(c.get("expiresAt")), cb.greaterThan(c.get("expiresAt"), now)));
		return usable;
	}

}
