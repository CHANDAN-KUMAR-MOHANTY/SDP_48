package soa.repo;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import soa.model.Notification;

@Repository
public interface NotificationRepo extends JpaRepository<Notification, Long> {

	List<Notification> findByRecipientUsernameOrderByCreatedAtDesc(String recipientUsername);

	List<Notification> findByRecipientUsernameAndStatusOrderByCreatedAtDesc(String recipientUsername, String status);

	List<Notification> findByEquipmentIdOrderByCreatedAtDesc(Long equipmentId);

	List<Notification> findByBookingReferenceOrderByCreatedAtDesc(String bookingReference);
}
