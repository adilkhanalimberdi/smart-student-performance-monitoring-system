package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.util.PasswordGenerator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Turns the advisor name SDU reports for a student into our advisor account.
 *
 * <p>An existing advisor matches when the names agree regardless of word order and case. Without a match a new
 * advisor account is created: "Sagynysh Nartaikyzy" becomes username {@code sagynysh} and email
 * {@code sagynysh.nartaikyzy@sdu.edu.kz}, with a long random password nobody knows. An admin hands out access by
 * resetting that password. Ambiguous names and deactivated accounts are left alone.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdvisorProvisioner {

	static final String EMAIL_DOMAIN = "sdu.edu.kz";

	private static final Map<Character, String> CYRILLIC = Map.ofEntries(
			Map.entry('а', "a"), Map.entry('ә', "a"), Map.entry('б', "b"), Map.entry('в', "v"), Map.entry('г', "g"),
			Map.entry('ғ', "g"), Map.entry('д', "d"), Map.entry('е', "e"), Map.entry('ё', "e"), Map.entry('ж', "zh"),
			Map.entry('з', "z"), Map.entry('и', "i"), Map.entry('й', "i"), Map.entry('к', "k"), Map.entry('қ', "q"),
			Map.entry('л', "l"), Map.entry('м', "m"), Map.entry('н', "n"), Map.entry('ң', "n"), Map.entry('о', "o"),
			Map.entry('ө', "o"), Map.entry('п', "p"), Map.entry('р', "r"), Map.entry('с', "s"), Map.entry('т', "t"),
			Map.entry('у', "u"), Map.entry('ұ', "u"), Map.entry('ү', "u"), Map.entry('ф', "f"), Map.entry('х', "kh"),
			Map.entry('һ', "h"), Map.entry('ц', "ts"), Map.entry('ч', "ch"), Map.entry('ш', "sh"), Map.entry('щ', "shch"),
			Map.entry('ъ', ""), Map.entry('ы', "y"), Map.entry('і', "i"), Map.entry('ь', ""), Map.entry('э', "e"),
			Map.entry('ю', "yu"), Map.entry('я', "ya")
	);

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;

	public Optional<User> findOrCreate(String sduAdvisorName) {
		String key = nameKey(sduAdvisorName);
		if (key.isEmpty()) {
			return Optional.empty();
		}

		List<User> matches = userRepository.findByRoleOrderByCreatedAtDesc(UserRole.ADVISOR).stream()
				.filter(advisor -> key.equals(nameKey(advisor.getFullName())))
				.toList();
		if (matches.size() > 1) {
			log.warn("SDU advisor name '{}' matches {} advisor accounts; not assigning", sduAdvisorName, matches.size());
			return Optional.empty();
		}
		if (matches.size() == 1) {
			User advisor = matches.getFirst();
			return advisor.isActive() ? Optional.of(advisor) : Optional.empty();
		}
		return create(sduAdvisorName);
	}

	private Optional<User> create(String sduAdvisorName) {
		String fullName = sduAdvisorName.trim().replaceAll("\\s+", " ");
		List<String> parts = Arrays.stream(fullName.split(" "))
				.map(AdvisorProvisioner::latin)
				.filter(part -> !part.isEmpty())
				.toList();
		if (parts.isEmpty()) {
			return Optional.empty();
		}

		User advisor = userRepository.save(User.builder()
				.username(uniqueUsername(parts))
				.email(uniqueEmail(String.join(".", parts)))
				.fullName(fullName)
				.password(passwordEncoder.encode(PasswordGenerator.generate(24)))
				.role(UserRole.ADVISOR)
				.isActive(true)
				.build());
		log.info("Created advisor account '{}' from SDU advisor name", advisor.getUsername());
		return Optional.of(advisor);
	}

	private String uniqueUsername(List<String> parts) {
		String first = parts.getFirst();
		if (!userRepository.existsByUsername(first)) {
			return first;
		}
		String full = String.join(".", parts);
		if (!userRepository.existsByUsername(full)) {
			return full;
		}
		for (int i = 2; ; i++) {
			if (!userRepository.existsByUsername(full + i)) {
				return full + i;
			}
		}
	}

	private String uniqueEmail(String localPart) {
		if (!userRepository.existsByEmail(localPart + "@" + EMAIL_DOMAIN)) {
			return localPart + "@" + EMAIL_DOMAIN;
		}
		for (int i = 2; ; i++) {
			String email = localPart + i + "@" + EMAIL_DOMAIN;
			if (!userRepository.existsByEmail(email)) {
				return email;
			}
		}
	}

	/**
	 * Lower-case ASCII form of one name part; Kazakh and Russian Cyrillic is transliterated.
	 */
	static String latin(String word) {
		StringBuilder out = new StringBuilder();
		for (char c : word.toLowerCase(Locale.ROOT).toCharArray()) {
			String mapped = CYRILLIC.get(c);
			if (mapped != null) {
				out.append(mapped);
			} else if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) {
				out.append(c);
			}
		}
		return out.toString();
	}

	static String nameKey(String name) {
		if (name == null) {
			return "";
		}
		return Arrays.stream(name.toLowerCase(Locale.ROOT).replace('.', ' ').split("\\s+"))
				.filter(part -> !part.isBlank())
				.sorted()
				.collect(Collectors.joining(" "));
	}

}
