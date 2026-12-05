package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.TelegramLink;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TelegramLinkRepository extends JpaRepository<TelegramLink, UUID> {

	Optional<TelegramLink> findByLinkCodeHash(String linkCodeHash);

	Optional<TelegramLink> findByChatId(Long chatId);

}
