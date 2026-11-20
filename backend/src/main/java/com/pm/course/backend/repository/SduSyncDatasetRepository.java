package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.SduSyncDataset;
import com.pm.course.backend.model.entity.SduSyncDatasetId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface SduSyncDatasetRepository extends JpaRepository<SduSyncDataset, SduSyncDatasetId> {

	List<SduSyncDataset> findByIdStudentId(UUID studentId);

	List<SduSyncDataset> findByIdStudentIdIn(Collection<UUID> studentIds);

}
