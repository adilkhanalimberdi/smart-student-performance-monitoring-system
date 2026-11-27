package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.util.PageRequests;
import org.springframework.data.jpa.domain.Specification;

/** Filters of the admin account list, evaluated in the database. */
public final class UserSpecifications {

	private UserSpecifications() {
	}

	/** Username, full name or email contains the search text, ignoring case. */
	public static Specification<User> matches(String search) {
		String pattern = PageRequests.likePattern(search);
		if (pattern == null) {
			return null;
		}
		return (root, query, cb) -> cb.or(
				cb.like(cb.lower(root.get("username")), pattern, '\\'),
				cb.like(cb.lower(root.get("fullName")), pattern, '\\'),
				cb.like(cb.lower(root.get("email")), pattern, '\\'));
	}

	public static Specification<User> hasRole(UserRole role) {
		return role == null ? null : (root, query, cb) -> cb.equal(root.get("role"), role);
	}

	public static Specification<User> isActive(Boolean isActive) {
		return isActive == null ? null : (root, query, cb) -> cb.equal(root.get("isActive"), isActive);
	}

}
