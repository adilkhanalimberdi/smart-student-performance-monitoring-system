package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdvisorProvisionerTest {

	@Mock
	private UserRepository userRepository;
	@Mock
	private PasswordEncoder passwordEncoder;

	@InjectMocks
	private AdvisorProvisioner provisioner;

	private static User advisor(String fullName, boolean active) {
		return User.builder().id(UUID.randomUUID()).fullName(fullName).role(UserRole.ADVISOR).isActive(active).build();
	}

	private User createdAccount(String sduName) {
		when(userRepository.findByRoleOrderByCreatedAtDesc(UserRole.ADVISOR)).thenReturn(List.of());
		when(passwordEncoder.encode(anyString())).thenReturn("hashed");
		when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
		assertThat(provisioner.findOrCreate(sduName)).isPresent();
		ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
		verify(userRepository).save(saved.capture());
		return saved.getValue();
	}

	@Test
	void existingAdvisor_isMatchedRegardlessOfWordOrderAndCase() {
		User adil = advisor("Adil Akhmetov", true);
		when(userRepository.findByRoleOrderByCreatedAtDesc(UserRole.ADVISOR)).thenReturn(List.of(adil, advisor("Aruzhan Sadykova", true)));

		assertThat(provisioner.findOrCreate("AKHMETOV  adil")).contains(adil);
		verify(userRepository, never()).save(any());
	}

	@Test
	void unknownAdvisor_getsAnAccountFromTheName() {
		User created = createdAccount("Sagynysh  Nartaikyzy");

		assertThat(created.getFullName()).isEqualTo("Sagynysh Nartaikyzy");
		assertThat(created.getUsername()).isEqualTo("sagynysh");
		assertThat(created.getEmail()).isEqualTo("sagynysh.nartaikyzy@sdu.edu.kz");
		assertThat(created.getRole()).isEqualTo(UserRole.ADVISOR);
		assertThat(created.isActive()).isTrue();
		assertThat(created.getPassword()).isEqualTo("hashed");
	}

	@Test
	void cyrillicName_isTransliterated() {
		User created = createdAccount("Сағыныш Нартайқызы");

		assertThat(created.getUsername()).isEqualTo("sagynysh");
		assertThat(created.getEmail()).isEqualTo("sagynysh.nartaiqyzy@sdu.edu.kz");
		assertThat(created.getFullName()).isEqualTo("Сағыныш Нартайқызы");
	}

	@Test
	void takenUsernameAndEmail_getAFreeVariant() {
		when(userRepository.existsByUsername("sagynysh")).thenReturn(true);
		when(userRepository.existsByEmail("sagynysh.nartaikyzy@sdu.edu.kz")).thenReturn(true);

		User created = createdAccount("Sagynysh Nartaikyzy");

		assertThat(created.getUsername()).isEqualTo("sagynysh.nartaikyzy");
		assertThat(created.getEmail()).isEqualTo("sagynysh.nartaikyzy2@sdu.edu.kz");
	}

	@Test
	void ambiguousOrDeactivatedOrBlank_assignsNobodyAndCreatesNothing() {
		when(userRepository.findByRoleOrderByCreatedAtDesc(UserRole.ADVISOR))
				.thenReturn(List.of(advisor("Adil Akhmetov", true), advisor("Akhmetov Adil", true), advisor("Old Advisor", false)));

		assertThat(provisioner.findOrCreate("Adil Akhmetov")).isEmpty();
		assertThat(provisioner.findOrCreate("Old Advisor")).isEmpty();
		assertThat(provisioner.findOrCreate("  ")).isEmpty();
		assertThat(provisioner.findOrCreate(null)).isEmpty();
		verify(userRepository, never()).save(any());
	}

}
