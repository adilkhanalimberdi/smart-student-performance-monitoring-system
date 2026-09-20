package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

	boolean existsByEmail(String email);

	boolean existsByUsername(String username);

	Optional<User> findByUsername(String username);

	List<User> findByRoleOrderByCreatedAtDesc(com.pm.course.backend.model.enums.UserRole role);

	List<User> findAllByOrderByCreatedAtDesc();

	long countByRole(com.pm.course.backend.model.enums.UserRole role);

	long countByIsActiveTrue();

}
