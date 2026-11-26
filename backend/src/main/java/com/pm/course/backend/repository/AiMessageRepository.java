package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiMessageRepository extends JpaRepository<AiMessage, UUID> {

	/** Newest first; the caller reverses a page to show it oldest first. */
	List<AiMessage> findByConversationIdOrderByCreatedAtDesc(UUID conversationId, Pageable pageable);

	boolean existsByConversationIdAndStatus(UUID conversationId, AiMessage.Status status);

	Optional<AiMessage> findByConversationIdAndClientMessageId(UUID conversationId, UUID clientMessageId);

	Optional<AiMessage> findByIdAndConversationId(UUID id, UUID conversationId);

	/** Questions a user asked since a moment, over all their conversations, for the daily limit. */
	@Query("""
			select count(m) from AiMessage m, AiConversation c
			where m.conversationId = c.id and c.ownerId = :ownerId and m.role = 'USER' and m.createdAt >= :since
			""")
	long countQuestionsSince(@Param("ownerId") UUID ownerId, @Param("since") Instant since);

}
