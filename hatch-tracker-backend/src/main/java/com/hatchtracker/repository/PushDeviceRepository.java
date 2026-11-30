package com.hatchtracker.repository;
import com.hatchtracker.entity.PushDevice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
public interface PushDeviceRepository extends JpaRepository<PushDevice,String> {
 @Transactional void deleteByAdminIdAndSessionHash(Long adminId,String sessionHash);
}
