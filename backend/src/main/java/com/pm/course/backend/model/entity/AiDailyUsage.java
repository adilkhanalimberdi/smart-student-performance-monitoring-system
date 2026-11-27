package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Questions a user asked the assistant on one day. Kept apart from the messages, so deleting a conversation does
 * not give the questions back.
 */
@Entity
@Table(name = "ai_daily_usage")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AiDailyUsage {

	@Embeddable
	public record Key(
			@Column(name = "user_id", nullable = false) UUID userId,
			@Column(name = "usage_date", nullable = false) LocalDate usageDate
	) implements Serializable {}

	@EmbeddedId
	private Key id;

	@Column(nullable = false)
	private int questions;

}
