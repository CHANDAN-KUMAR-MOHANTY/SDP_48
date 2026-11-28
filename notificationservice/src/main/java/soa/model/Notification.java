package soa.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "notifications")
public class Notification {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "recipient_username", nullable = false)
	private String recipientUsername;

	@Column(name = "booking_reference")
	private String bookingReference;

	@Column(name = "equipment_id")
	private Long equipmentId;

	@Column(name = "equipment_name")
	private String equipmentName;

	@Column(name = "notification_type", nullable = false)
	private String notificationType; // READY_FOR_DISPATCH, DISPATCHED, DELIVERED_ON_SITE, RETURNED_AVAILABLE, GENERAL

	@Column(name = "title", nullable = false)
	private String title;

	@Column(name = "message", columnDefinition = "TEXT", nullable = false)
	private String message;

	@Column(name = "status", nullable = false)
	private String status; // UNREAD, READ

	@Column(name = "created_at", nullable = false)
	private String createdAt;

	public Notification() {
	}

	public Notification(String recipientUsername, String bookingReference, Long equipmentId, String equipmentName,
			String notificationType, String title, String message, String status, String createdAt) {
		this.recipientUsername = recipientUsername;
		this.bookingReference = bookingReference;
		this.equipmentId = equipmentId;
		this.equipmentName = equipmentName;
		this.notificationType = notificationType;
		this.title = title;
		this.message = message;
		this.status = status;
		this.createdAt = createdAt;
	}

	public Long getId() {
		return id;
	}

	public void setId(Long id) {
		this.id = id;
	}

	public String getRecipientUsername() {
		return recipientUsername;
	}

	public void setRecipientUsername(String recipientUsername) {
		this.recipientUsername = recipientUsername;
	}

	public String getBookingReference() {
		return bookingReference;
	}

	public void setBookingReference(String bookingReference) {
		this.bookingReference = bookingReference;
	}

	public Long getEquipmentId() {
		return equipmentId;
	}

	public void setEquipmentId(Long equipmentId) {
		this.equipmentId = equipmentId;
	}

	public String getEquipmentName() {
		return equipmentName;
	}

	public void setEquipmentName(String equipmentName) {
		this.equipmentName = equipmentName;
	}

	public String getNotificationType() {
		return notificationType;
	}

	public void setNotificationType(String notificationType) {
		this.notificationType = notificationType;
	}

	public String getTitle() {
		return title;
	}

	public void setTitle(String title) {
		this.title = title;
	}

	public String getMessage() {
		return message;
	}

	public void setMessage(String message) {
		this.message = message;
	}

	public String getStatus() {
		return status;
	}

	public void setStatus(String status) {
		this.status = status;
	}

	public String getCreatedAt() {
		return createdAt;
	}

	public void setCreatedAt(String createdAt) {
		this.createdAt = createdAt;
	}
}
