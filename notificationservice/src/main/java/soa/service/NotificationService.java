package soa.service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.stereotype.Service;

import soa.model.Notification;
import soa.repo.NotificationRepo;

@Service
public class NotificationService {

	private final NotificationRepo NR;
	private final DiscoveryClient DC;

	public NotificationService(NotificationRepo NR, DiscoveryClient DC) {
		this.NR = NR;
		this.DC = DC;
	}

	public Object sendNotification(Notification notification) {
		Map<String, Object> response = new HashMap<>();

		if (notification.getRecipientUsername() == null || notification.getRecipientUsername().isBlank() ||
			notification.getTitle() == null || notification.getTitle().isBlank() ||
			notification.getMessage() == null || notification.getMessage().isBlank()) {

			response.put("code", 400);
			response.put("status", "Validation Failed");
			response.put("message", "Missing required fields: recipientUsername, title, message");
			return response;
		}

		if (notification.getNotificationType() == null || notification.getNotificationType().isBlank()) {
			notification.setNotificationType("GENERAL");
		}

		if (notification.getStatus() == null || notification.getStatus().isBlank()) {
			notification.setStatus("UNREAD");
		}

		if (notification.getCreatedAt() == null || notification.getCreatedAt().isBlank()) {
			notification.setCreatedAt(LocalDateTime.now().toString());
		}

		try {
			Notification saved = NR.save(notification);
			response.put("code", 200);
			response.put("status", "Notification Sent Successfully");
			response.put("data", saved);
		} catch (Exception e) {
			response.put("code", 500);
			response.put("status", "Error Sending Notification");
			response.put("message", e.getMessage());
		}

		return response;
	}

	public Object getNotificationsByUser(String username) {
		Map<String, Object> response = new HashMap<>();
		List<Notification> list = NR.findByRecipientUsernameOrderByCreatedAtDesc(username);
		response.put("code", 200);
		response.put("username", username);
		response.put("total", list.size());
		response.put("notifications", list);
		return response;
	}

	public Object getUnreadNotificationsByUser(String username) {
		Map<String, Object> response = new HashMap<>();
		List<Notification> list = NR.findByRecipientUsernameAndStatusOrderByCreatedAtDesc(username, "UNREAD");
		response.put("code", 200);
		response.put("username", username);
		response.put("unreadCount", list.size());
		response.put("notifications", list);
		return response;
	}

	public Object markAsRead(Long id) {
		Map<String, Object> response = new HashMap<>();
		Optional<Notification> opt = NR.findById(id);
		if (opt.isEmpty()) {
			response.put("code", 404);
			response.put("message", "Notification not found with ID: " + id);
			return response;
		}

		Notification n = opt.get();
		n.setStatus("READ");
		NR.save(n);

		response.put("code", 200);
		response.put("status", "Notification Marked as Read");
		response.put("data", n);
		return response;
	}

	public Object getNotificationsByEquipment(Long equipmentId) {
		Map<String, Object> response = new HashMap<>();
		List<Notification> list = NR.findByEquipmentIdOrderByCreatedAtDesc(equipmentId);
		response.put("code", 200);
		response.put("equipmentId", equipmentId);
		response.put("total", list.size());
		response.put("notifications", list);
		return response;
	}

	public Object getAllNotifications() {
		Map<String, Object> response = new HashMap<>();
		List<Notification> list = NR.findAll();
		response.put("code", 200);
		response.put("total", list.size());
		response.put("notifications", list);
		return response;
	}
}
