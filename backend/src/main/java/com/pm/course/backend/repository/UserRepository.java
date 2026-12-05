package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID>, JpaSpecificationExecutor<User> {

	boolean existsByEmail(String email);

	boolean existsByEmailAndIdNot(String email, UUID id);

	boolean existsByUsername(String username);

	Optional<User> findByUsername(String username);

	Optional<User> findBySduStudentId(String sduStudentId);

	List<User> findByRoleOrderByCreatedAtDesc(UserRole role);

	List<User> findByRoleAndIsActiveTrue(UserRole role);


	long countByRole(UserRole role);

	long countByIsActiveTrue();

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select u from User u where u.id = :id")
	Optional<User> findForUpdateById(@Param("id") UUID id);

}
